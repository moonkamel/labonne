"""Étapes reprenables : harvest (catégories) → select → enrich (pages fichiers) → export."""
from __future__ import annotations

import csv
import json
import logging
import math
import random
from collections import Counter, defaultdict
from pathlib import Path

from .build import build_stamp
from .config import COUNTRIES, EXCLUDE_TITLE, FREE_LICENSE, Country
from .http import PoliteClient, wiki_url
from .models import Candidate, CatalogStamp
from .parse import parse_category, parse_file_page, parse_title

log = logging.getLogger("timbres_catalog")

YEARS_PER_COUNTRY = 30      # années échantillonnées par pays
OVERSAMPLE = 1.6            # réserve de candidats par rapport au quota


class Store:
    """Fichiers JSONL d'état dans data/ : on peut interrompre et relancer à tout moment."""

    def __init__(self, root: Path):
        self.root = root
        root.mkdir(parents=True, exist_ok=True)
        self.pool = root / "pool.jsonl"            # tous les fichiers éligibles vus
        self.harvested = root / "harvested.json"   # catégories déjà lues
        self.enriched = root / "enriched.jsonl"    # fiches acceptées
        self.rejects = root / "rejects.jsonl"      # fichiers écartés (licence, image…)

    def read_jsonl(self, path: Path) -> list[dict]:
        if not path.exists():
            return []
        return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]

    def append(self, path: Path, obj: dict) -> None:
        with path.open("a") as f:
            f.write(json.dumps(obj, ensure_ascii=False) + "\n")


def sample_years(country: Country, n: int = YEARS_PER_COUNTRY) -> list[int]:
    years = list(country.years)
    if len(years) <= n:
        return years
    step = len(years) / n
    return [years[int(i * step)] for i in range(n)]


def harvest(client: PoliteClient, store: Store, countries: list[Country]) -> None:
    done: set[str] = set(json.loads(store.harvested.read_text())) if store.harvested.exists() else set()
    for country in countries:
        for year in sample_years(country):
            cat = "Category:" + country.category.format(year=year)
            if cat in done:
                continue
            r = client.get(wiki_url(cat))
            n = 0
            if r is not None:
                files, _next = parse_category(r.text)
                for title in files:
                    if EXCLUDE_TITLE.search(title):
                        continue
                    store.append(store.pool, Candidate(title=title, country=country.key, year=year, category=cat).model_dump())
                    n += 1
            log.info("harvest %s %s : %d fichiers retenus", country.key, year, n)
            done.add(cat)
            store.harvested.write_text(json.dumps(sorted(done)))


def select(store: Store, countries: list[Country], seed: int = 1849) -> list[Candidate]:
    """Ordre de traitement équilibré : tour de rôle entre les années de chaque pays,
    puis entrelacement des pays. Les doublons (même numéro de catalogue) sont écartés."""
    rng = random.Random(seed)
    by_country: dict[str, dict[int, list[Candidate]]] = defaultdict(lambda: defaultdict(list))
    seen: set[tuple[str, str]] = set()
    for row in store.read_jsonl(store.pool):
        c = Candidate(**row)
        if EXCLUDE_TITLE.search(c.title):
            continue
        key = (c.country, parse_title(c.title).catalog_ref or c.title)
        if key in seen:
            continue
        seen.add(key)
        by_country[c.country][c.year].append(c)

    queues: dict[str, list[Candidate]] = {}
    for country in countries:
        years = by_country.get(country.key, {})
        for lst in years.values():
            rng.shuffle(lst)
        order: list[Candidate] = []
        limit = math.ceil(country.quota * OVERSAMPLE)
        while len(order) < limit and any(years.values()):
            for y in sorted(years):
                if years[y]:
                    order.append(years[y].pop())
        queues[country.key] = order[:limit]

    out: list[Candidate] = []
    while any(queues.values()):
        for k in list(queues):
            if queues[k]:
                out.append(queues[k].pop(0))
    return out


def still_valid(row: dict) -> bool:
    """Une fiche déjà acceptée reste-t-elle valable avec les règles actuelles ?"""
    return not EXCLUDE_TITLE.search(row["commons_title"])


def still_rejected(row: dict) -> bool:
    """Un rejet pour licence est réexaminé si la licence est désormais acceptée."""
    return not (row["reason"] or "").startswith("licence/image") or not FREE_LICENSE.search(row["reason"])


def enrich(client: PoliteClient, store: Store, countries: list[Country], max_requests: int | None = None) -> None:
    quotas = {c.key: c.quota for c in countries}
    rows = store.read_jsonl(store.enriched)
    accepted = Counter(row["country_key"] for row in rows if still_valid(row))
    done = {row["commons_title"] for row in rows}
    done |= {row["title"] for row in store.read_jsonl(store.rejects) if still_rejected(row)}
    start = client.requests_made
    for cand in select(store, countries):
        if cand.title in done or accepted[cand.country] >= quotas[cand.country]:
            continue
        if max_requests is not None and client.requests_made - start >= max_requests:
            log.info("limite de requêtes atteinte")
            return
        r = client.get(wiki_url(cand.title))
        reason = None
        stamp: CatalogStamp | None = None
        if r is None:
            reason = "absent"
        else:
            try:
                page = parse_file_page(cand.title, r.text)
                stamp = build_stamp(cand, page)
                if stamp is None:
                    reason = f"licence/image : {page.licenses or '—'}"
            except Exception as e:      # fiche invalide (validation pydantic…)
                reason = f"invalide : {e.__class__.__name__}: {str(e)[:160]}"
        if stamp:
            store.append(store.enriched, stamp.model_dump(mode="json"))
            accepted[cand.country] += 1
            log.info("+ %s %d/%d %s", cand.country, accepted[cand.country], quotas[cand.country], stamp.name)
        else:
            store.append(store.rejects, {"title": cand.title, "reason": reason})
            log.info("- %s %s", cand.title, reason)
        done.add(cand.title)


def export(store: Store, out_dir: Path, server_json: Path | None, countries: list[Country]) -> list[dict]:
    order = {c.key: i for i, c in enumerate(countries)}
    rows = [CatalogStamp(**r).model_dump(mode="json") for r in store.read_jsonl(store.enriched) if still_valid(r)]
    seen: set[str] = set()
    rows = [r for r in rows if not (r["commons_title"] in seen or seen.add(r["commons_title"]))]
    rows = [r for r in rows if r["country_key"] in order]
    rows.sort(key=lambda r: (order[r["country_key"]], r["year"], r["slug"]))
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "stamps.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1))
    with (out_dir / "stamps.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ["slug"])
        w.writeheader()
        for r in rows:
            w.writerow({k: ("|".join(v) if isinstance(v, list) else v) for k, v in r.items()})
    if server_json:
        albums = [
            {"slug": c.album, "name": c.album_name, "country": c.name_fr, "count": sum(r["country_key"] == c.key for r in rows)}
            for c in countries
        ]
        server_json.write_text(json.dumps({"albums": [a for a in albums if a["count"]], "stamps": rows}, ensure_ascii=False, indent=1))
    return rows


def countries_by_keys(keys: list[str] | None) -> list[Country]:
    return [c for c in COUNTRIES if not keys or c.key in keys]

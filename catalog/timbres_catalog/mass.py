"""Collecte à grande échelle (objectif ≈ 100 000 timbres) depuis Wikimedia Commons.

Étapes reprenables ; tout l'état est dans data/mass/, on peut couper et relancer à tout moment.

1. discover : lit « Stamps by year by country » et « Postage stamps by year by country »,
   puis, pour chaque pays, ses catégories d'année (« 1965 stamps of Hungary »…).
2. list     : lit les galeries de ces catégories (et leurs sous-catégories de la même année),
   page après page (?filefrom=, autorisé par robots.txt). On obtient titre, vignette et
   dimensions de chaque fichier sans ouvrir sa page.
3. enrich   : ouvre la page File: de chaque candidat (licence, auteur, infos Colnect) et
   fabrique la fiche, en tournant entre pays et années pour rester équilibré.
4. export   : écrit data/mass/catalog-full.jsonl.gz, lu par le seed du serveur.

Seules les pages /wiki/Category:… et /wiki/File:… sont lues (robots.txt interdit /w/ et l'API).
"""
from __future__ import annotations

import gzip
import json
import logging
import re
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import unquote

from bs4 import BeautifulSoup

from .build import build_stamp
from .config import EXCLUDE_TITLE, Country
from .countries import EXTRA_BY_YEAR, REGION_NAMES, MassCountry, country_for
from .http import PoliteClient, wiki_url
from .models import Candidate
from .parse import parse_file_page

log = logging.getLogger("timbres_catalog.mass")

ROOTS = ["Category:Stamps by year by country", "Category:Postage stamps by year by country"]
_BY_YEAR = re.compile(r"^Category:(?:Postage s|S)tamps of (.+) by year$")
_YEAR = re.compile(r"(?<!\d)(18[4-9]\d|19\d\d|20[0-3]\d)(?!\d)")
_DECADE = re.compile(r"(?<!\d)(18[4-9]0|19\d0|20[0-3]0)s(?!\w)")
# Sous-catégories qui ne contiennent pas des timbres isolés.
SKIP_SUBCAT = re.compile(
    r"cover|postcard|post card|postmark|cancel|stationery|envelope|revenue|fiscal|cinderella|essay|proof|specimen|"
    r"sheet|block|booklet|\bFDC\b|first day|maximum card|meter|label|forger|fake|unissued|telegraph|by subject|"
    r"souvenir|vignette|perfin|overprint errors|design|artist|engraver|printing|varieties",
    re.I,
)
PERIODS = [(1840, 1899, "1840-1899"), (1900, 1939, "1900-1939"), (1940, 1969, "1940-1969"), (1970, 1999, "1970-1999"), (2000, 2100, "depuis 2000")]


def period_of(year: int) -> tuple[str, str]:
    for lo, hi, label in PERIODS:
        if lo <= year <= hi:
            return f"{lo}", label
    return "autre", "autres années"


def to_country(mc: MassCountry) -> Country:
    return Country(mc.key, mc.name_fr, "", "", range(0), 0, f"m-{mc.key}", mc.name_fr, de=mc.de)


def _cat_title(href: str) -> str:
    return unquote(href.split("#")[0][len("/wiki/"):]).replace("_", " ")


def parse_listing(html: str) -> tuple[list[str], list[dict], str | None]:
    """Sous-catégories, fichiers (titre, vignette, dimensions) et suite (« filefrom ») d'une page de catégorie."""
    soup = BeautifulSoup(html, "html.parser")
    subcats: list[str] = []
    box = soup.find(id="mw-subcategories")
    if box:
        for a in box.select('a[href^="/wiki/Category:"]'):
            t = _cat_title(a["href"])
            if t not in subcats:
                subcats.append(t)
    files: list[dict] = []
    media = soup.find(id="mw-category-media")
    nxt = None
    if media:
        for li in media.select("li.gallerybox"):
            a = li.select_one("a.mw-file-description")
            img = li.select_one("img")
            if not a or not img:
                continue
            title = _cat_title(a["href"])
            try:
                w, h = int(img.get("data-file-width", 0)), int(img.get("data-file-height", 0))
            except ValueError:
                w = h = 0
            files.append({"title": title, "w": w, "h": h})
        for a in media.find_all("a"):
            if a.get_text(strip=True) == "next page" and "filefrom=" in a.get("href", ""):
                m = re.search(r"filefrom=([^&#]+)", a["href"])
                nxt = m.group(1) if m else None
                break
    return subcats, files, nxt


class MassStore:
    def __init__(self, root: Path):
        self.root = root
        root.mkdir(parents=True, exist_ok=True)
        self.countries = root / "countries.json"      # {en: catégorie « by year »}
        self.yearcats = root / "yearcats.json"        # {en: [[année, catégorie], …]}
        self.listed = root / "listed.txt"             # catégories d'année entièrement lues
        self.pool = root / "pool.jsonl"
        self.enriched = root / "enriched.jsonl"
        self.rejects = root / "rejects.jsonl"
        self.export = root / "catalog-full.jsonl.gz"

    def load(self, path: Path, default):
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default

    def save(self, path: Path, obj) -> None:
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")
        tmp.replace(path)

    def jsonl(self, path: Path) -> list[dict]:
        if not path.exists():
            return []
        out = []
        for line in path.read_text(encoding="utf-8").splitlines():
            try:
                out.append(json.loads(line))
            except json.JSONDecodeError:      # ligne tronquée par une coupure : ignorée
                pass
        return out

    def append(self, path: Path, rows: list[dict]) -> None:
        with path.open("a", encoding="utf-8") as f:
            for r in rows:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")


def discover(client: PoliteClient, store: MassStore) -> None:
    countries: dict[str, str] = store.load(store.countries, {})
    if not countries:
        for root in ROOTS:
            r = client.get(wiki_url(root))
            if r is None:
                continue
            subcats, _, _ = parse_listing(r.text)
            for c in subcats:
                if m := _BY_YEAR.match(c):
                    countries.setdefault(m.group(1), c)
        for en in EXTRA_BY_YEAR:
            countries.setdefault(en, f"Category:Stamps of {en} by year")
        store.save(store.countries, countries)
        log.info("%d pays trouvés", len(countries))

    yearcats: dict[str, list] = store.load(store.yearcats, {})
    for en, cat in sorted(countries.items()):
        if en in yearcats:
            continue
        found: dict[int, str] = {}
        r = client.get(wiki_url(cat))
        subcats = parse_listing(r.text)[0] if r is not None else []
        # Certains pays ont une seconde catégorie « Postage stamps of X by year » imbriquée.
        for c in list(subcats):
            m = _BY_YEAR.match(c)
            if m and m.group(1) == en and c != cat:
                r2 = client.get(wiki_url(c))
                subcats += parse_listing(r2.text)[0] if r2 is not None else []
        for c in subcats:
            if SKIP_SUBCAT.search(c) or _BY_YEAR.match(c):
                continue
            if _DECADE.search(c) and not _YEAR.search(c.replace(_DECADE.search(c).group(0), "")):
                r2 = client.get(wiki_url(c))        # « 1960s stamps of X » : un niveau de plus
                for c2 in parse_listing(r2.text)[0] if r2 is not None else []:
                    if (m := _YEAR.search(c2)) and not SKIP_SUBCAT.search(c2):
                        found.setdefault(int(m.group(1)), c2)
            elif m := _YEAR.search(c):
                found.setdefault(int(m.group(1)), c)
        yearcats[en] = sorted([y, c] for y, c in found.items())
        store.save(store.yearcats, yearcats)
        log.info("%s : %d années", en, len(found))


def _list_category(client: PoliteClient, cat: str, year: int, en: str, seen: set[str], depth: int = 0) -> list[dict]:
    rows: list[dict] = []
    url = wiki_url(cat)
    nxt: str | None = None
    first = True
    while first or nxt:
        r = client.get(url + (f"?filefrom={nxt}" if nxt else ""))
        if r is None:
            break
        subcats, files, nxt = parse_listing(r.text)
        for f in files:
            t = f["title"]
            if t in seen or EXCLUDE_TITLE.search(t) or min(f["w"], f["h"]) < 60:
                continue
            seen.add(t)
            rows.append({"title": t, "en": en, "year": year, "category": cat, "w": f["w"], "h": f["h"]})
        if first and depth < 1:
            for c in subcats:
                if str(year) in c and not SKIP_SUBCAT.search(c):
                    rows += _list_category(client, c, year, en, seen, depth + 1)
        first = False
    return rows


def list_files(client: PoliteClient, store: MassStore, max_requests: int | None = None) -> None:
    yearcats: dict[str, list] = store.load(store.yearcats, {})
    listed = set(store.listed.read_text(encoding="utf-8").splitlines()) if store.listed.exists() else set()
    seen = {r["title"] for r in store.jsonl(store.pool)}
    # Ordre : on tourne entre les pays, une année à la fois, pour avoir vite de tout.
    queues = {en: [(y, c) for y, c in cats if c not in listed] for en, cats in yearcats.items()}
    start = client.requests_made
    while any(queues.values()):
        for en in sorted(queues):
            if not queues[en]:
                continue
            if max_requests is not None and client.requests_made - start >= max_requests:
                log.info("limite de requêtes atteinte (list)")
                return
            year, cat = queues[en].pop(0)
            rows = _list_category(client, cat, year, en, seen)
            store.append(store.pool, rows)
            with store.listed.open("a", encoding="utf-8") as f:
                f.write(cat + "\n")
            log.info("list %s %d : +%d (total %d)", en, year, len(rows), len(seen))


def _enrich_order(pool: list[dict], done: set[str]) -> list[dict]:
    by: dict[str, dict[int, list[dict]]] = defaultdict(lambda: defaultdict(list))
    for r in pool:
        if r["title"] not in done:
            by[r["en"]][r["year"]].append(r)
    queues: dict[str, list[dict]] = {}
    for en, years in by.items():
        order: list[dict] = []
        while any(years.values()):
            for y in sorted(years):
                if years[y]:
                    order.append(years[y].pop(0))
        queues[en] = order
    out: list[dict] = []
    while any(queues.values()):
        for en in sorted(queues):
            if queues[en]:
                out.append(queues[en].pop(0))
    return out


def enrich(client: PoliteClient, store: MassStore, target: int = 100_000, max_requests: int | None = None) -> None:
    accepted = store.jsonl(store.enriched)
    done = {r["commons_title"] for r in accepted} | {r["title"] for r in store.jsonl(store.rejects)}
    count = len(accepted)
    start = client.requests_made
    for row in _enrich_order(store.jsonl(store.pool), done):
        if count >= target:
            log.info("objectif atteint : %d timbres", count)
            return
        if max_requests is not None and client.requests_made - start >= max_requests:
            log.info("limite de requêtes atteinte (enrich)")
            return
        mc = country_for(row["en"])
        r = client.get(wiki_url(row["title"]))
        stamp, reason = None, None
        if r is None:
            reason = "absent"
        else:
            try:
                page = parse_file_page(row["title"], r.text)
                cand = Candidate(title=row["title"], country=mc.key, year=row["year"], category=row["category"])
                stamp = build_stamp(cand, page, to_country(mc))
                if stamp is None:
                    reason = f"licence/image/non postal : {page.licenses or '—'}"
            except Exception as e:      # fiche invalide
                reason = f"invalide : {e.__class__.__name__}: {str(e)[:160]}"
        if stamp:
            p, _ = period_of(stamp.year)
            stamp.album = f"m-{mc.key}-{p}"
            stamp.region = mc.region
            store.append(store.enriched, [stamp.model_dump(mode="json")])
            count += 1
            if count % 100 == 0:
                log.info("enrich : %d timbres (%s)", count, mc.name_fr)
        else:
            store.append(store.rejects, [{"title": row["title"], "reason": reason}])


def export(store: MassStore) -> dict:
    rows = store.jsonl(store.enriched)
    seen: set[str] = set()
    out = []
    for r in rows:
        if r["commons_title"] in seen or r["slug"] in seen or EXCLUDE_TITLE.search(r["commons_title"]):
            continue
        seen.add(r["commons_title"])
        seen.add(r["slug"])
        out.append(r)
    with gzip.open(store.export, "wt", encoding="utf-8") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    stats = {"stamps": len(out), "countries": len({r["country_key"] for r in out}), "albums": len({r["album"] for r in out})}
    log.info("export : %s → %s", stats, store.export)
    return stats


def status(store: MassStore) -> dict:
    yearcats = store.load(store.yearcats, {})
    listed = set(store.listed.read_text(encoding="utf-8").splitlines()) if store.listed.exists() else set()
    pool = store.jsonl(store.pool)
    enriched = store.jsonl(store.enriched)
    return {
        "pays": len(store.load(store.countries, {})),
        "pays_explorés": len(yearcats),
        "catégories_année": sum(len(v) for v in yearcats.values()),
        "catégories_lues": len(listed),
        "fichiers_repérés": len(pool),
        "timbres_prêts": len(enriched),
        "rejets": len(store.jsonl(store.rejects)),
        "par_région": dict(Counter(REGION_NAMES.get(r.get("region") or "", "?") for r in enriched)),
    }

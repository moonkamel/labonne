"""Enrichissement par l'API Colnect (CAPI) : tirage, impression, références catalogue…

Protocole (identique à celui d'OpenNumismat et de Tellico) :
  GET https://api.colnect.net/{lang}/api/{APP_ID}/{action}
  en-têtes  Capi-Timestamp: <secondes unix>
            Capi-Hash: HMAC-SHA256(API_KEY, "/{lang}/api/{APP_ID}/{action}" + ">|<" + timestamp)

Les identifiants restent sur ta machine : variables d'environnement COLNECT_APP_ID et
COLNECT_API_KEY, ou fichier catalog/.env (ignoré par git). Ils ne sont jamais écrits
dans le cache, les journaux ni les fichiers produits.

Plus de la moitié des timbres Commons sont des imports Colnect (« Stamp of Hungary -
1916 - Colnect 248750 - … ») : leur identifiant Colnect est connu, une requête
`item/cat/stamps/id/N` suffit. Le résultat est un tableau aligné sur `field_titles`.
Sortie : data/colnect/overlay.json, lu par le seed du serveur.
"""
from __future__ import annotations

import gzip
import hashlib
import hmac
import json
import logging
import os
import re
import time
from dataclasses import dataclass
from pathlib import Path

import httpx

from .config import USER_AGENT

log = logging.getLogger(__name__)

API = "https://api.colnect.net"
CATEGORY = "stamps"
COLNECT_ID = re.compile(r"\bColnect (\d+)\b")


class ColnectError(Exception):
    pass


class QuotaExhausted(ColnectError):
    pass


@dataclass
class Credentials:
    app_id: str
    api_key: str


def load_credentials(env_file: Path | None = None) -> Credentials:
    values = dict(os.environ)
    if env_file and env_file.exists():
        for line in env_file.read_text(encoding="utf-8-sig").splitlines():  # BOM PowerShell toléré
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                values.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    app_id, key = values.get("COLNECT_APP_ID", ""), values.get("COLNECT_API_KEY", "")
    if not app_id or not key:
        raise ColnectError(
            "Identifiants Colnect absents : crée catalog/.env avec\n"
            "  COLNECT_APP_ID=…\n  COLNECT_API_KEY=…"
        )
    return Credentials(app_id, key)


def sign(path: str, api_key: str, timestamp: str) -> str:
    return hmac.new(api_key.encode(), f"{path}>|<{timestamp}".encode(), hashlib.sha256).hexdigest()


class ColnectClient:
    """Client CAPI : signature, cache disque, espacement, respect du quota annoncé."""

    def __init__(self, creds: Credentials, cache_dir: Path, lang: str = "en", min_interval: float = 1.0,
                 reserve: int = 5, session: httpx.Client | None = None, sleep=time.sleep, clock=time.time):
        self.creds, self.lang = creds, lang
        self.cache_dir = cache_dir
        cache_dir.mkdir(parents=True, exist_ok=True)
        self.min_interval, self.reserve = min_interval, reserve
        # Colnect exige HTTP/2 (réponse 426 en HTTP/1.1) : httpx[http2] plutôt que requests.
        self.session = session or httpx.Client(http2=True, headers={"User-Agent": USER_AGENT}, timeout=60)
        self.sleep, self.clock = sleep, clock
        self._last = 0.0
        self.requests_made = 0
        self.quota: dict[str, str] = {}

    def _cache_file(self, action: str) -> Path:
        h = hashlib.sha1(f"{self.lang}/{action}".encode()).hexdigest()
        return self.cache_dir / h[:2] / f"{h}.json"

    def get(self, action: str, use_cache: bool = True):
        action = action.strip("/")
        cached = self._cache_file(action)
        if use_cache and cached.exists():
            return json.loads(cached.read_text(encoding="utf-8"))
        remaining = self.quota.get("remaining")
        if remaining is not None and remaining.isdigit() and int(remaining) <= self.reserve:
            raise QuotaExhausted(self._quota_msg())

        path = f"/{self.lang}/api/{self.creds.app_id}/{action}"
        for attempt in range(4):
            wait = self.min_interval - (time.monotonic() - self._last)
            if wait > 0:
                self.sleep(wait)
            self._last = time.monotonic()
            ts = str(int(self.clock()))
            headers = {"Capi-Timestamp": ts, "Capi-Hash": sign(path, self.creds.api_key, ts)}
            self.requests_made += 1
            try:
                r = self.session.get(API + path, headers=headers, timeout=60)
            except httpx.HTTPError:
                self.sleep(15 * (attempt + 1))
                continue
            for k in ("limit", "remaining", "reset"):
                v = r.headers.get(f"x-ratelimit-{k}")
                if v is not None:
                    self.quota[k] = v
            text = r.text.strip()
            if text.startswith("Limits exceeded") or r.status_code == 429:
                raise QuotaExhausted(text[:80] or "HTTP 429")
            if r.status_code in (401, 403) or text.startswith("Invalid key"):
                raise ColnectError(f"Accès refusé par Colnect (HTTP {r.status_code}) : {text[:120]}")
            if r.status_code in (500, 502, 503, 504):
                self.sleep(30 * 2**attempt)
                continue
            if r.status_code == 426:
                raise ColnectError("Colnect exige HTTP/2 : installe les dépendances (py -m pip install -e .)")
            if r.status_code == 404 or text.startswith(("404 Not Found", "Visit colnect.com", "<!DOCTYPE")):
                data = None
            else:
                r.raise_for_status()
                data = json.loads(text)
                if isinstance(data, dict) and "error" in data:
                    raise ColnectError(f"Erreur Colnect : {data['error']}")
            cached.parent.mkdir(parents=True, exist_ok=True)
            cached.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            return data
        raise ColnectError(f"Abandon après 4 tentatives : {action}")

    def _quota_msg(self) -> str:
        reset = self.quota.get("reset", "")
        when = time.strftime("%d/%m %H:%M", time.localtime(int(reset))) if reset.isdigit() else "?"
        return f"quota Colnect atteint ({self.quota.get('remaining')}/{self.quota.get('limit')}), réinitialisation : {when}"


# --------------------------------------------------------------------------- données


def colnect_id(stamp: dict) -> int | None:
    for field in ("catalog_ref", "commons_title"):
        m = COLNECT_ID.search(stamp.get(field) or "")
        if m:
            return int(m.group(1))
    return None


def read_catalog_stamps(small: Path, full: Path) -> list[dict]:
    """Timbres du petit catalogue et de l'export massif (s'ils existent)."""
    out: list[dict] = []
    if full.exists():
        with gzip.open(full, "rt", encoding="utf-8", errors="replace") as f:
            for line in f:
                try:
                    out.append(json.loads(line))
                except json.JSONDecodeError:
                    pass
    if small.exists():
        out.extend(json.loads(small.read_text(encoding="utf-8")).get("stamps", []))
    return out


def wanted_ids(stamps: list[dict]) -> list[int]:
    """Identifiants Colnect à interroger, les mieux cotés d'abord (cartes rares = plus visibles)."""
    best: dict[int, float] = {}
    for s in stamps:
        cid = colnect_id(s)
        if cid:
            best[cid] = max(best.get(cid, 0.0), float(s.get("cote_eur") or 0))
    return [cid for cid, _ in sorted(best.items(), key=lambda kv: (-kv[1], kv[0]))]


_INT = re.compile(r"[\d][\d\s.,'’]*")


def parse_print_run(value) -> int | None:
    if value in (None, "", 0, "0"):
        return None
    if isinstance(value, (int, float)):
        return int(value) if value > 0 else None
    text = str(value).lower().replace(" ", " ")
    m = _INT.search(text)
    if not m:
        return None
    digits = re.sub(r"\D", "", m.group(0))
    if not digits:
        return None
    n = float(digits)
    tail = text[m.end():].strip()
    if tail.startswith(("million", "mio", "m ")) or tail == "m":
        # « 1.5 million » : on relit avec la décimale
        num = re.sub(r"[\s'’]", "", m.group(0)).replace(",", ".")
        try:
            n = float(num) * 1_000_000
        except ValueError:
            n *= 1_000_000
    return int(n) if n >= 1 else None


def _clean(v) -> str | None:
    if v is None:
        return None
    s = re.sub(r"\[/?\w+\]", "", str(v)).strip()
    return s or None


def _ids(value) -> list[int]:
    """« 9,65 » / 4903 / "" → identifiants."""
    return [int(x) for x in re.split(r"[,\s]+", str(value or "")) if x.isdigit()]


def _names(value, table: dict[int, str] | None) -> str | None:
    if isinstance(value, str) and value and not _ids(value):
        return _clean(value)                      # déjà un nom
    names = [table[i] for i in _ids(value) if table and i in table]
    return ", ".join(names) or None


def _currency(cur: str | None) -> str | None:
    """« fi - Hungarian fillér » → « Hungarian fillér »."""
    if not cur or cur.isdigit():
        return None
    return cur.split(" - ", 1)[1].strip() if " - " in cur else cur


Lookups = dict[str, dict[int, str]]          # "colors" / "designers" / "printers" → id → nom
LOOKUPS = ("colors", "designers", "printers")


def to_overlay(fields: list[str], row: list, lookups: Lookups | None = None) -> dict:
    """Ligne `item` (alignée sur field_titles) → champs utiles au jeu."""
    if len(row) != len(fields):
        raise ColnectError(f"ligne de {len(row)} valeurs pour {len(fields)} champs : l'API a changé ?")
    lookups = lookups or {}
    d = dict(zip(fields, row))
    out: dict = {}
    if (tirage := parse_print_run(d.get("Print run") or d.get("Known mintage") or d.get("Mintage"))):
        out["tirage"] = tirage
    printing = _clean(d.get("Printing"))
    perf, paper, wmk = _clean(d.get("Perforation")), _clean(d.get("Paper")), _clean(d.get("Watermark"))
    wmk = wmk and re.sub(r"\s*\[.*?\]", "", wmk)          # « Stephan's Crown [Up] » → sans orientation
    extras = [x for x in (perf and f"dentelure {perf}", paper and f"papier {paper.lower()}",
                          wmk and f"filigrane {wmk}") if x]
    if printing or extras:
        out["printing"] = ", ".join([printing] * bool(printing) + extras)[:160]
    if (designer := _names(d.get("Designers") or d.get("Designer"), lookups.get("designers"))):
        out["designer"] = designer[:120]
    if (printer := _names(d.get("Printers"), lookups.get("printers"))):
        out["printer"] = printer[:120]
    if (codes := _clean(d.get("Catalog Codes"))):
        out["catalog_codes"] = codes[:160]
    if (issued := _clean(d.get("Issued on"))):
        out["issued_on"] = issued
    if (series := _clean(d.get("Series"))):
        out["series"] = series[:120]
    fv, cur = _clean(d.get("FaceValue")), _currency(_clean(d.get("Currency")))
    if fv and fv not in ("0", "0.00"):
        out["face_value"] = f"{fv} {cur}" if cur else fv
    if (colors := _names(d.get("Colors"), lookups.get("colors"))):
        out["colors"] = colors
    if isinstance(d.get("Score"), (int, float)) and d["Score"] > 0:
        out["score"] = float(d["Score"])          # popularité Colnect (gardée pour plus tard)
    return out


# --------------------------------------------------------------------------- étapes


class ColnectStore:
    def __init__(self, root: Path):
        self.root = root
        root.mkdir(parents=True, exist_ok=True)
        self.fields_file = root / "fields.json"
        self.items_file = root / "items.jsonl"        # {"id": N, "row": [...]} ; row null = inconnu
        self.overlay_file = root / "overlay.json"

    def fields(self) -> list[str] | None:
        return json.loads(self.fields_file.read_text(encoding="utf-8")) if self.fields_file.exists() else None

    def done(self) -> dict[int, list | None]:
        out: dict[int, list | None] = {}
        if self.items_file.exists():
            for line in self.items_file.read_text(encoding="utf-8", errors="replace").splitlines():
                try:
                    rec = json.loads(line)
                    out[int(rec["id"])] = rec.get("row")
                except (json.JSONDecodeError, KeyError, ValueError):
                    pass
        return out

    def append(self, cid: int, row) -> None:
        with self.items_file.open("a", encoding="utf-8") as f:
            f.write(json.dumps({"id": cid, "row": row}, ensure_ascii=False) + "\n")


def probe(client: ColnectClient, store: ColnectStore, sample_id: int | None = None) -> dict:
    fields = client.get(f"field_titles/cat/{CATEGORY}", use_cache=False)
    store.fields_file.write_text(json.dumps(fields, ensure_ascii=False), encoding="utf-8")
    countries = client.get(f"countries/cat/{CATEGORY}")
    info: dict = {"champs": fields, "pays": len(countries or []), "quota": dict(client.quota)}
    lookups = fetch_lookups(client)
    info["listes"] = {n: len(t) for n, t in lookups.items()}
    if sample_id:
        row = client.get(f"item/cat/{CATEGORY}/id/{sample_id}")
        if row:
            info["exemple_jeu"] = to_overlay(fields, row, lookups)
    return info


def fetch_lookup(client: ColnectClient, name: str) -> dict[int, str]:
    """Liste « id, nom, … » (colors, designers, printers). Vide si l'API ne la propose pas."""
    try:
        rows = client.get(f"{name}/cat/{CATEGORY}") or []
    except ColnectError as e:
        log.warning("Colnect : liste %s indisponible (%s)", name, e)
        return {}
    if not isinstance(rows, list):
        return {}
    return {int(r[0]): str(r[1]).strip() for r in rows
            if isinstance(r, list) and len(r) >= 2 and str(r[0]).isdigit() and str(r[1]).strip()}


def fetch_lookups(client: ColnectClient | None) -> Lookups:
    return {n: fetch_lookup(client, n) for n in LOOKUPS} if client is not None else {}


def sync(client: ColnectClient, store: ColnectStore, ids: list[int], max_requests: int | None = None) -> int:
    fields = store.fields() or client.get(f"field_titles/cat/{CATEGORY}")
    store.fields_file.write_text(json.dumps(fields, ensure_ascii=False), encoding="utf-8")
    done = store.done()
    todo = [i for i in ids if i not in done]
    log.info("Colnect : %d timbres déjà lus, %d à lire", len(done), len(todo))
    start = client.requests_made
    fetched = 0
    try:
        for cid in todo:
            if max_requests is not None and client.requests_made - start >= max_requests:
                break
            row = client.get(f"item/cat/{CATEGORY}/id/{cid}")
            if row is not None and (not isinstance(row, list) or len(row) != len(fields)):
                raise ColnectError(f"réponse inattendue pour {cid} : l'API a changé ? Relance --phase probe")
            store.append(cid, row)
            fetched += 1
            if fetched % 100 == 0:
                log.info("  %d/%d (quota restant : %s)", fetched, len(todo), client.quota.get("remaining", "?"))
    except QuotaExhausted as e:
        log.warning("Arrêt : %s. Relance la même commande plus tard, elle reprendra.", e)
    return fetched


def build_overlay(client: ColnectClient | None, store: ColnectStore) -> dict:
    fields = store.fields()
    if not fields:
        raise ColnectError("Lance d'abord --phase probe")
    lookups = fetch_lookups(client)
    overlay: dict[str, dict] = {}
    for cid, row in store.done().items():
        if row:
            try:
                o = to_overlay(fields, row, lookups)
            except ColnectError:
                continue
            if o:
                overlay[str(cid)] = o
    store.overlay_file.write_text(json.dumps(overlay, ensure_ascii=False, indent=0), encoding="utf-8")
    return overlay


def status(store: ColnectStore, stamps: list[dict]) -> dict:
    ids = wanted_ids(stamps)
    done = store.done()
    overlay = json.loads(store.overlay_file.read_text(encoding="utf-8")) if store.overlay_file.exists() else {}
    return {
        "timbres_catalogue": len(stamps),
        "avec_identifiant_colnect": len(ids),
        "lus": sum(1 for i in ids if i in done),
        "introuvables": sum(1 for i in ids if i in done and done[i] is None),
        "enrichis (overlay.json)": len(overlay),
        "avec_tirage": sum(1 for o in overlay.values() if "tirage" in o),
        "avec_impression": sum(1 for o in overlay.values() if "printing" in o),
        "avec_dessinateur": sum(1 for o in overlay.values() if "designer" in o),
        "avec_references": sum(1 for o in overlay.values() if "catalog_codes" in o),
    }


# --------------------------------------------------------------------------- photos des timbres édités
#
# 14 des 70 timbres édités n'ont pas de photo libre sur Commons. Colnect en a une : on la cherche
# par pays + année (`list` renvoie [id, série, émetteur, photo recto, photo verso, description,
# codes catalogue, nom]) et des mots-clés. Les images restent hébergées par Colnect (i.colnect.net).

IMAGE_HOST = "https://i.colnect.net"

# slug → (pays Colnect, année, mots-clés : tous requis, valeur faciale attendue dans le nom/description ou None)
EDITED_SEARCH: dict[str, tuple[str, int, list[str], str | None]] = {
    "marianne-cocteau-1961": ("France", 1961, ["marianne"], "0.25"),
    "reunion-1852-15c": ("Reunion", 1852, [], "15"),
    "oceanie-1913-tahitienne": ("French Oceania", 1913, [], "10"),
    "monaco-1939-stade-louis-ii": ("Monaco", 1939, ["stadium"], "10"),
    "monaco-1950-avenement-rainier": ("Monaco", 1950, ["rainier"], "15"),
    "monaco-1955-jules-verne": ("Monaco", 1955, ["verne"], "8"),
    "monaco-1960-musee-oceanographique": ("Monaco", 1960, ["museum"], "0.25"),
    "monaco-1969-concours-bouquets": ("Monaco", 1969, ["bouquet"], "0.40"),
    "monaco-1983-princesse-grace": ("Monaco", 1983, ["grace"], "10"),
    "france-1924-jeux-olympiques-paris": ("France", 1924, ["olympic"], "25"),
    "japon-1948-mikaeri-bijin": ("Japan", 1948, ["beauty"], "5"),
    "france-1961-braque-messagers": ("France", 1961, ["braque"], None),
    "france-1961-matisse-nu-bleu": ("France", 1961, ["matisse"], None),
    "chine-1980-singe": ("China", 1980, ["monkey"], "8"),
}
COUNTRY_ALIASES = {"French Oceania": ["French Polynesia", "Oceania"], "Reunion": ["Réunion", "Reunion Island"],
                   "China": ["China, People's Republic", "People's Republic of China", "China (PRC)"]}


def urlize(name: str) -> str:
    """Nom → segment d'URL d'image Colnect (règle d'OpenNumismat/Tellico)."""
    name = re.sub(r"&[^;]+;", "_", name)
    name = re.sub(r"[.\"><\\:/?#\[\]@!$&'()*+,;=]", "", name)
    name = re.sub(r"[^\x00-\x7F]", "", name)
    return re.sub(r"[\s_]+", "_", name).strip("_")


def image_url(picture_id: int, name: str, size: str = "f") -> str:
    """size : t (125 px), f (300 px), b (1024 px)."""
    return f"{IMAGE_HOST}/{size}/{picture_id // 1000}/{picture_id % 1000:03d}/{urlize(name)}.jpg"


def item_page(item_id: int, name: str) -> str:
    return f"https://colnect.com/en/stamps/stamp/{item_id}-{urlize(name)}"


def _norm(s: str) -> str:
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", s.lower()) if not unicodedata.combining(c))


def country_ids(client: ColnectClient) -> dict[str, int]:
    out: dict[str, int] = {}
    for row in client.get(f"countries/cat/{CATEGORY}") or []:
        if isinstance(row, list):
            cid = next((v for v in row if isinstance(v, int) or (isinstance(v, str) and v.isdigit())), None)
            name = next((v for v in row if isinstance(v, str) and not v.isdigit()), None)
            if cid is not None and name:
                out[_norm(name)] = int(cid)
    return out


def _score(row: list, terms: list[str], face: str | None) -> int:
    text = _norm(" ".join(str(v) for v in row[5:] if v))
    if any(_norm(t) not in text for t in terms):
        return 0
    score = 1 + len(terms)
    if face and re.search(rf"(?<![\d.,]){re.escape(face)}(?![\d])", text.replace(",", ".")):
        score += 2
    if not row[3]:
        score = 0                                 # pas de photo
    return score


def find_edited_images(client: ColnectClient, store: ColnectStore) -> dict:
    countries = country_ids(client)
    found: dict[str, dict] = {}
    report: dict[str, list] = {}
    for slug, (country, year, terms, face) in EDITED_SEARCH.items():
        cid = next((countries[_norm(n)] for n in [country, *COUNTRY_ALIASES.get(country, [])] if _norm(n) in countries), None)
        if cid is None:
            report[slug] = [f"pays introuvable : {country}"]
            continue
        rows = [r for r in client.get(f"list/cat/{CATEGORY}/country/{cid}/year/{year}") or [] if isinstance(r, list) and len(r) >= 8]
        ranked = sorted(((s, r) for r in rows if (s := _score(r, terms, face))), key=lambda x: (-x[0], int(x[1][0])))
        report[slug] = [f"{r[0]} · {r[7]} · {r[5]}"[:110] for _, r in ranked[:3]] or [f"aucun candidat sur {len(rows)} timbres"]
        if ranked:
            _, r = ranked[0]
            item_id, pic, name = int(r[0]), int(r[3]), str(r[7])
            found[slug] = {
                "url": image_url(pic, name, "f"),
                "url_large": image_url(pic, name, "b"),
                "author": "Colnect",
                "license": "© Colnect, affichée via l'API CAPI",
                "source": item_page(item_id, name),
                "colnect_id": item_id,
                "name": name,
            }
    (store.root / "edited-images.json").write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding="utf-8")
    return {"trouvees": len(found), "sur": len(EDITED_SEARCH), "candidats": report}

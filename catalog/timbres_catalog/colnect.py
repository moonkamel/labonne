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

# slug → (pays Colnect, année, mots-clés : l'un d'eux suffit ([] = tous), valeur faciale attendue ou None).
# La valeur faciale est vérifiée sur la fiche `item` de chaque candidat (la liste ne la donne pas).
EDITED_SEARCH: dict[str, tuple[str, int | tuple[int, ...], list[str], float | None]] = {
    "marianne-cocteau-1961": ("France", 1961, ["cocteau"], 0.25),
    "reunion-1852-15c": ("Reunion", 1852, [], 15),
    "oceanie-1913-tahitienne": ("French Oceania", 1913, ["tahitian"], 10),
    "monaco-1939-stade-louis-ii": ("Monaco", 1939, ["stadium"], 10),
    "monaco-1950-avenement-rainier": ("Monaco", 1950, ["rainier"], 15),
    "monaco-1955-jules-verne": ("Monaco", 1955, ["verne", "under the sea", "leagues", "nemo", "nautilus", "submarine"], 8),
    "monaco-1960-musee-oceanographique": ("Monaco", 1960, ["museum"], 0.25),
    # Monaco émet ses timbres du Concours de bouquets en novembre, l'année d'avant le concours.
    "monaco-1969-concours-bouquets": ("Monaco", (1968, 1969), ["bouquet", "arrangement", "floral", "flower"], 0.40),
    "monaco-1983-princesse-grace": ("Monaco", 1983, ["grace"], 10),
    "france-1924-jeux-olympiques-paris": ("France", 1924, ["olympic"], 25),
    "japon-1948-mikaeri-bijin": ("Japan", 1948, ["beauty looking back", "beauty"], 5),
    "france-1961-braque-messagers": ("France", 1961, ["braque"], None),
    "france-1961-matisse-nu-bleu": ("France", 1961, ["matisse"], None),
    # « Monkey King » (Sun Wukong) n'est pas le timbre de l'année du Singe : mots-clés précis seulement.
    "chine-1980-singe": ("China", 1980, ["year of the monkey", "golden monkey", "gengshen"], 8),
}
# Essayés dans l'ordre : « China » seul désigne chez Colnect la Chine d'avant 1949.
COUNTRY_ALIASES = {
    "French Oceania": ["French Oceania", "French Polynesia", "Oceania"],
    "Reunion": ["Reunion", "Réunion", "Reunion Island"],
    "China": ["China, People's Republic", "People's Republic of China", "China (PRC)", "China PRC", "China"],
}
# Blocs, feuillets, carnets : on veut le timbre seul.
# (Pas de « C » : le catalogue Sakura numérote les timbres du Japon « Sak:JP C123 ».)
SHEET = re.compile(r"(?<![A-Za-z])(BL|BF|MS|KB|MH)\s?\d*[A-Z]?(?![a-z])")

# Choix vérifiés à la main sur la 3e passe réelle (fiche Colnect → id) :
# - Marianne de Cocteau : seule fiche (Yt 1282) ; Colnect indique 0,20, le catalogue Yvert 0,25.
# - Jules Verne 1955 : « Captain Nemo, Submarine (20,000 Miles Under the Sea) », Yt 435, 25 F.
EDITED_PINS: dict[str, int] = {
    "marianne-cocteau-1961": 27275,
    "monaco-1955-jules-verne": 31687,
}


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


# Colonnes de l'action `list` (vérifié sur l'API) :
# [id, série, émetteur, photo recto, photo verso, codes catalogue, description, nom]
L_ID, L_FRONT, L_CODES, L_DESC, L_NAME = 0, 3, 5, 6, 7


def _is_sheet(codes: str) -> bool:
    """Un des codes désigne un bloc, feuillet ou carnet (« Mi:MC BL22 », « Mi:JP 428A KB »)."""
    return any(SHEET.search(c.split(" ", 1)[-1]) for c in codes.split(",") if ":" in c)


def _candidates(rows: list, terms: list[str]) -> list[list]:
    """Lignes `list` avec photo, hors blocs, qui contiennent un des mots-clés.

    Les mots-clés sont classés : un candidat qui contient le 1er passe avant un candidat qui ne
    contient que le 2e ; à égalité, l'émission principale (id le plus bas) d'abord."""
    ranked = []
    for r in rows:
        if not (isinstance(r, list) and len(r) > L_NAME and r[L_FRONT]):
            continue
        if _is_sheet(str(r[L_CODES] or "")):
            continue
        text = _norm(f"{r[L_NAME]} {r[L_DESC]}")
        rank = next((i for i, t in enumerate(terms) if _norm(t) in text), None) if terms else 0
        if rank is not None:
            ranked.append((rank, int(r[L_ID]), r))
    return [r for _, _, r in sorted(ranked, key=lambda x: x[:2])]


def _face(row: list, fields: list[str]) -> float | None:
    try:
        return float(dict(zip(fields, row)).get("FaceValue"))
    except (TypeError, ValueError):
        return None


def _same_face(value: float | None, face: float) -> bool:
    """Même valeur, ou même valeur exprimée dans l'unité voisine (25 c = 0,25 F)."""
    if value is None:
        return False
    return any(abs(value * k - face) < 1e-6 for k in (1, 100, 0.01))


def _line(r: list, mark: str, value: float | None = None) -> str:
    v = f" · valeur {value:g}" if value is not None else ""
    return f"{mark} {r[L_ID]} · {r[L_NAME]} · {str(r[L_CODES] or '')[:45]}{v}"[:140]


def _found(item_id: int, picture_id: int, name: str) -> dict:
    return {
        "url": image_url(picture_id, name, "f"),
        "url_large": image_url(picture_id, name, "b"),
        "author": "Colnect",
        "license": "© Colnect, affichée via l'API CAPI",
        "source": item_page(item_id, name),
        "colnect_id": item_id,
        "name": name,
    }


def find_edited_images(client: ColnectClient, store: ColnectStore, max_checks: int = 12) -> dict:
    countries = country_ids(client)
    fields = store.fields() or client.get(f"field_titles/cat/{CATEGORY}")
    found: dict[str, dict] = {}
    report: dict[str, list] = {}
    for slug, item_id in EDITED_PINS.items():
        item = client.get(f"item/cat/{CATEGORY}/id/{item_id}")
        d = dict(zip(fields, item)) if item and len(item) == len(fields) else {}
        if not d.get("FrontPicture"):
            report[slug] = [f"✘ fiche {item_id} sans photo"]
            continue
        name = str(d.get("Name") or slug)
        found[slug] = _found(item_id, int(d["FrontPicture"]), name)
        report[slug] = [f"✔ {item_id} · {name} · {str(d.get('Catalog Codes') or '')[:45]} · choisi à la main"]
    for slug, (country, year, terms, face) in EDITED_SEARCH.items():
        if slug in EDITED_PINS:
            continue
        names = COUNTRY_ALIASES.get(country, [country])
        cid = next((countries[_norm(n)] for n in names if _norm(n) in countries), None)
        if cid is None:
            report[slug] = [f"pays introuvable : {country}"]
            continue
        rows = [r for y in (year if isinstance(year, tuple) else (year,))
                for r in client.get(f"list/cat/{CATEGORY}/country/{cid}/year/{y}") or []]
        cands = _candidates(rows, terms)
        if not cands:
            titles = sorted({str(r[L_NAME]) for r in rows if isinstance(r, list) and len(r) > L_NAME})
            report[slug] = [f"aucun candidat sur {len(rows)} timbres ; noms : " + " | ".join(titles)[:2500]]
            continue
        chosen, lines = None, []
        if face is None:
            chosen = cands[0]
            lines = [_line(r, "✔" if r is chosen else " ") for r in cands[:4]]
        else:
            for r in cands[:max_checks]:
                item = client.get(f"item/cat/{CATEGORY}/id/{int(r[L_ID])}")
                value = _face(item, fields) if item and len(item) == len(fields) else None
                ok = chosen is None and _same_face(value, face)
                if ok:
                    chosen = r
                lines.append(_line(r, "✔" if ok else " ", value))
            if chosen is None:
                lines.append(f"✘ non retenu : aucune valeur {face:g} parmi {min(len(cands), max_checks)} vérifiés")
        report[slug] = lines
        if chosen is None:
            continue
        found[slug] = _found(int(chosen[L_ID]), int(chosen[L_FRONT]), str(chosen[L_NAME]))
    (store.root / "edited-images.json").write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding="utf-8")
    return {"trouvees": len(found), "sur": len(EDITED_SEARCH), "candidats": report}

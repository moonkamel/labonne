"""Transforme une page de fichier Commons en fiche de timbre pour le jeu."""
from __future__ import annotations

import hashlib
import re
from urllib.parse import quote

from .config import COUNTRIES, FREE_LICENSE, REFERENCE_YEAR, Country
from .models import Candidate, CatalogStamp, FilePage
from .parse import parse_title

BY_KEY: dict[str, Country] = {c.key: c for c in COUNTRIES}

# Mots-clés (catégories, thèmes Colnect, nom) → thèmes du jeu.
THEME_RULES: list[tuple[str, str]] = [
    (r"\b(bird|fauna|animal|mammal|insect|butterfl|fish(?:es)?\b|reptile|dogs?\b|cats?\b|horses?\b|wildlife|zoos?\b|marine life)", "Faune"),
    (r"\b(flower|flora|plant|tree|orchid|roses?\b|fruit)", "Fleurs"),
    (r"\b(fung|mushroom|nature|landscape|mountain|lake|river|national park|forest)", "Nature"),
    (r"\b(sport|olympic|football|soccer|athlet|chess|gymnast|skis?\b|boxing|cycling|swimming|weightlifting|wrestling|canoe|kayak|rowing|fencing|judo|tennis|hockey|basketball|volleyball|handball|marathon|equestrian)", "Sports"),
    (r"\b(space|cosmo|astronaut|rocket|satellite|sputnik|gagarin|moons?\b)", "Espace"),
    (r"\b(aircraft|aviation|airplane|aeroplane|airline|helicopter|airmail|air mail)", "Aviation"),
    (r"\b(ships?\b|boats?\b|sail|navy|naval|maritime|ports?\b|lighthouse)", "Marine"),
    (r"\b(rail|locomotive|train|cars?\b|automobile|bus(?:es)?\b|trams?\b|transport|bicycle|truck)", "Transports"),
    (r"\b(paint|painting|arts?\b|sculpture|museum|icons?\b|artist|drawing)", "Art"),
    (r"\b(architect|building|church|cathedral|mosque|castle|bridge|monument|tower|palace)", "Architecture"),
    (r"\b(coat of arms|heraldry|flags?\b|emblem)", "Héraldique"),
    (r"\b(scien|physic|chemist|medic|health|astronom|mathemat|research)", "Sciences"),
    (r"\b(music|composer|theatre|theater|dance|ballet|opera|cinema|films?\b|literature|writer|poet)", "Culture"),
    (r"\b(people|person|portrait|famous|politician|lenin|president|kings?\b|queens?\b|scientist)", "Personnages"),
    (r"\b(wars?\b|revolution|anniversar|independence|history|histor|battle|victory|congress)", "Histoire"),
]

_FACE_CAT = re.compile(
    r"^(\d+(?:[.,]\d+)?) ([^0-9]*?\b(?:centavo|cruzeiro|real|reais|ruble|rouble|kopeck|kopek|pengő|forint|fillér|rupee|paisa|paise|"
    r"rupiah|sen|franc|centime|dinar|pfennig|mark|lira|lirot|agora|agorot|prut|shekel|sol|soles|inti|leu|lei|ban|bani|kopiyka|hryvnia)"
    r"[^0-9]*?) stamps$",
    re.I,
)
_SUBJECT_CAT = re.compile(r"^(.+?) on stamps$")


def free_license(page: FilePage) -> str | None:
    for lic in page.licenses:
        if FREE_LICENSE.search(lic):
            return lic
    return None


def themes_for(page: FilePage, name: str) -> list[str]:
    hay = " ".join([*page.categories, page.info.get("Themes", ""), name]).lower()
    out = [theme for pat, theme in THEME_RULES if re.search(pat, hay)]
    return out[:3] or ["Histoire"]


def face_value(page: FilePage, fallback: str | None) -> str:
    if v := page.info.get("Face value"):
        return v
    if fallback:
        return fallback
    for c in page.categories:
        if m := _FACE_CAT.match(c):
            return f"{m.group(1)} {m.group(2)}"
    return "non indiquée"


def _jitter(key: str) -> float:
    h = int(hashlib.sha1(key.encode()).hexdigest()[:8], 16)
    return 0.75 + (h % 1000) / 1000 * 0.5          # 0,75 – 1,25


def estimate_cote(year: int, emission: str | None, name: str, key: str) -> float:
    """Ordre de grandeur selon l'âge — ce n'est PAS une cote de catalogue."""
    age = REFERENCE_YEAR - year
    for min_age, base in ((150, 120), (120, 40), (90, 12), (70, 5), (50, 2), (30, 1)):
        if age >= min_age:
            break
    else:
        base = 0.6
    e = (emission or "").lower() + " " + name.lower()
    if "commemorative" in e:
        base *= 1.3
    if re.search(r"postage due|official|taxe|service", e):
        base *= 1.5
    return round(base * _jitter(key), 2)


def slugify(text: str) -> str:
    import unicodedata
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60].strip("-")


def thumb_url(page: FilePage) -> str | None:
    if not page.original_url:
        return None
    m = re.match(r"https://upload\.wikimedia\.org/wikipedia/commons/(\w)/(\w\w)/(.+)$", page.original_url)
    if not m:
        return page.original_url
    width = page.width or 0
    size = 330 if width > 330 else 250 if width > 250 else None
    if size is None:
        return page.original_url
    a, ab, fname = m.groups()
    thumb = f"{size}px-{fname}"
    if fname.lower().endswith((".tif", ".tiff")):
        thumb += ".jpg"
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{a}/{ab}/{fname}/{thumb}"


def _clean_name(name: str) -> str:
    name = name.replace("_", " ").strip(" .-")
    name = re.sub(r"\s+", " ", name)
    if len(name) > 88:
        name = name[:87].rsplit(" ", 1)[0] + "…"
    return name[0].upper() + name[1:] if name else name


_GENERIC_DESC = re.compile(r"^(stamp|postage stamp|stamp of [\w ]+|[\w ]+ stamp|\d{4})\.?$", re.I)
# Descriptions qui parlent de la photo ou du déposant, ou qui recopient un modèle : pas un nom de timbre.
_BAD_DESC = re.compile(r"\b(I|my|me|mine)\b|digital image|scann?(ed)?\b|uploaded|own work|photograph|^country\s*:|^\s*(series|title)\s*:", re.I)
# Pas des timbres-poste : fiscaux, sceaux, vignettes, entiers postaux…
NOT_POSTAGE = re.compile(
    r"\b(revenue|fiscal|court fee|tax stamp|cinderella|interpostal seal|savings stamp|telegraph stamp|postal stationery|"
    r"poster stamp|charity label|stamp duty|tobacco|consular)\b",
    re.I,
)


def build_stamp(cand: Candidate, page: FilePage, country: Country | None = None) -> CatalogStamp | None:
    """Fiche courte, uniquement à partir d'informations lues sur Commons. None si inutilisable."""
    lic = free_license(page)
    img = thumb_url(page)
    if not lic or not img:
        return None
    if NOT_POSTAGE.search(" ".join([cand.title, page.description_en or "", *page.categories])):
        return None
    country = country or BY_KEY[cand.country]
    ti = parse_title(cand.title)

    name = ti.name
    if not name and page.description_en and not _GENERIC_DESC.match(page.description_en.strip()) and not _BAD_DESC.search(page.description_en):
        name = page.description_en.split(". ")[0] if len(page.description_en) > 88 else page.description_en
    ref = ti.catalog_ref
    if not name:
        # sujet déduit d'une catégorie thématique (« Olympic weightlifting on stamps »)
        for c in page.categories:
            m = _SUBJECT_CAT.match(c)
            if m and country.name_fr.lower() not in c.lower() and " of " not in c:
                name = m.group(1)
                break
    if not name:
        name = f"Timbre {country.name_fr} {cand.year}" + (f" ({ref})" if ref else "")
    name = _clean_name(name)
    if len(name) < 2:
        return None

    emission = page.info.get("Emission")
    series = (page.info.get("Series") or ti.series or "").replace("_", " ").strip() or None
    issued_on = page.info.get("Issued on")
    fv = face_value(page, ti.face_value)
    themes = themes_for(page, name + " " + (series or ""))
    codes = page.info.get("Catalog codes")
    catalog_ref = ref
    if codes:
        first = codes.split(" · ")[0]
        catalog_ref = f"{first} ({ref})" if ref else first

    # Fiche courte en français, à partir des seules données vérifiables.
    kind = "Timbre commémoratif" if (emission or "").lower() == "commemorative" else "Timbre"
    when = f"émis le {issued_on}" if issued_on and re.match(r"\d{4}-\d\d-\d\d$", issued_on) else f"émis en {cand.year}"
    parts = [f"{kind} {when} par {country.article}." if country.article else f"{kind} {country.de} {when}."]
    if series:
        parts.append(f"Série « {series} ».")
    parts.append(f"Sujet : {name}.")
    if fv != "non indiquée":
        parts.append(f"Valeur faciale : {fv}.")
    parts.append(f"Thèmes : {', '.join(themes)}.")
    if catalog_ref:
        parts.append(f"Référence : {catalog_ref}.")
    history = " ".join(parts)
    if len(history) > 700:
        history = history[:699].rsplit(" ", 1)[0] + "…"
    if len(history) < 60:
        history += " Image et données issues de Wikimedia Commons."

    source_url = f"https://commons.wikimedia.org/wiki/{quote(cand.title.replace(' ', '_'), safe=':/()_,-.')}"
    source = "Wikimedia Commons" + (", d'après Colnect" if ti.colnect else "")
    slug_base = slugify(f"{country.key}-{cand.year}-{name}") or f"{country.key}-{cand.year}"
    digest = hashlib.sha1(cand.title.encode()).hexdigest()[:6]

    return CatalogStamp(
        slug=f"{slug_base}-{digest}",
        commons_title=cand.title,
        country_key=country.key,
        country=country.name_fr,
        year=cand.year,
        name=name,
        face_value=fv,
        issued_on=issued_on,
        emission=emission,
        series=series,
        catalog_ref=catalog_ref,
        themes=themes,
        cote_eur=estimate_cote(cand.year, emission, name, cand.title),
        image_url=img,
        image_author=page.author or "Auteur inconnu",
        image_license=lic,
        source_url=source_url,
        history=history,
        source=source,
        album=country.album,
    )

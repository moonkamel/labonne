"""Lecture des pages HTML de Commons (catégories et fichiers) et des noms de fichiers."""
from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import unquote

from bs4 import BeautifulSoup

from .models import FilePage

# Champs Colnect jugés fiables (cohérents avec le titre du fichier). Les autres
# (tirage, couleur, gomme, filigrane, date d'expiration…) sont souvent du remplissage.
TRUSTED_INFO = {"Face value", "Issued on", "Emission", "Series", "Themes", "Catalog codes"}


def parse_category(html: str) -> tuple[list[str], str | None]:
    """Fichiers listés sur une page de catégorie + lien « page suivante » éventuel."""
    soup = BeautifulSoup(html, "html.parser")
    files: list[str] = []
    box = soup.find(id="mw-category-media") or soup
    for a in box.select('a[href^="/wiki/File:"]'):
        title = a.get("title") or unquote(a["href"][len("/wiki/"):]).replace("_", " ")
        if title.startswith("File:") and title not in files:
            files.append(title)
    nxt = None
    for a in box.find_all("a"):
        if a.get_text(strip=True) == "next page" and "filefrom=" in a.get("href", ""):
            m = re.search(r"filefrom=([^&#]+)", a["href"])
            if m:
                nxt = unquote(m.group(1))
            break
    return files, nxt


def _text(el) -> str:
    for s in el.find_all(["style", "script"]):
        s.decompose()
    return re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()


def parse_file_page(title: str, html: str) -> FilePage:
    soup = BeautifulSoup(html, "html.parser")

    licenses: list[str] = []
    for el in soup.select(".licensetpl_short"):
        t = _text(el)
        if t and t not in licenses:
            licenses.append(t)

    def field(fid: str):
        td = soup.find(id=fid)
        return td.find_next_sibling("td") if td else None

    author = field("fileinfotpl_aut")
    author_txt = None
    if author:
        author_txt = _text(author)
        author_txt = re.sub(r"\s*(Date of birth|Description|Link back to Creator|wikidata:|Authority file|Alternative names|Work location).*", "", author_txt)
        author_txt = re.sub(r"(Unknown author\s*)+", "Auteur inconnu", author_txt).strip(" .;,") or None

    desc_en = None
    desc = field("fileinfotpl_desc")
    if desc:
        en = desc.find(class_="description", lang="en") or desc.find(lang="en")
        if en:
            for lab in en.select(".language"):
                lab.decompose()
            desc_en = _text(en) or None

    date = field("fileinfotpl_date")
    info: dict[str, str] = {}
    for td in soup.select("td.fileinfo-paramfield"):
        label = re.sub(r"InfoField$", "", _text(td)).strip()
        if label in TRUSTED_INFO:
            val = td.find_next_sibling("td")
            if val:
                info[label] = re.sub(r"\s*·\s*", " · ", _text(val))

    cats = [a.get("title", "")[len("Category:"):] for a in soup.select("#mw-normal-catlinks a[title^='Category:']")]

    width = height = None
    m = re.search(r"([\d,]+)\s*×\s*([\d,]+)\s*pixels", html)
    if m:
        width, height = (int(x.replace(",", "")) for x in m.groups())
    orig = soup.select_one("a.internal[href^='https://upload.wikimedia.org/']")
    original_url = orig["href"].split("?")[0] if orig else None

    return FilePage(
        title=title,
        licenses=licenses,
        author=author_txt,
        description_en=desc_en,
        date=_text(date) if date else None,
        categories=cats,
        width=width,
        height=height,
        original_url=original_url,
        info=info,
    )


# --- Noms de fichiers -------------------------------------------------------

@dataclass
class TitleInfo:
    name: str | None = None
    series: str | None = None
    face_value: str | None = None
    catalog_ref: str | None = None
    colnect: bool = False


_COLNECT = re.compile(r"^File:Stamp of .+? - (\d{4}) - Colnect (\d+) - (?:\d+ - )?(.+)\.\w+$")
_SOVIET = re.compile(r"^File:The Soviet Union (\d{4}) CPA (\d+\w?) stamp \((.+)\)(?: (?:cancelled|used|mint|CTO))?\.\w+$", re.I)
_SOVIET_VALUE = re.compile(r"\s+(\d+(?:[.,]\d+)?)\s?(k|kop|r|rub)\.?$", re.I)
_DDR = re.compile(r"MiNr\.?\s*(\d+\w?)", re.I)
_BELARUS = re.compile(r"Stamp of Belarus (\d+\w?)")


def parse_title(title: str) -> TitleInfo:
    m = _COLNECT.match(title)
    if m:
        return TitleInfo(name=m.group(3).strip(), catalog_ref=f"Colnect {m.group(2)}", colnect=True)
    m = _SOVIET.match(title)
    if m:
        desc = m.group(3).strip()
        value = None
        v = _SOVIET_VALUE.search(desc)
        if v:
            value = f"{v.group(1)} {'kopeck' if v.group(2).lower().startswith('k') else 'rouble'}"
            desc = desc[: v.start()].strip()
        parts = [p.strip() for p in re.split(r"\.\s+", desc) if p.strip()]
        name = parts[-1] if len(parts) > 1 and len(parts[-1]) > 3 else desc
        series = ". ".join(parts[:-1]) if len(parts) > 1 else None
        return TitleInfo(name=name, series=series, face_value=value, catalog_ref=f"CFA/CPA {m.group(2)}")
    m = _DDR.search(title)
    if m:
        return TitleInfo(catalog_ref=f"Michel {m.group(1)}")
    m = _BELARUS.search(title)
    if m:
        return TitleInfo(catalog_ref=f"n° {m.group(1)}")
    return TitleInfo()

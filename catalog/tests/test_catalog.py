import re
from pathlib import Path

import pytest

from timbres_catalog.build import build_stamp, estimate_cote, face_value, themes_for, thumb_url
from timbres_catalog.config import EXCLUDE_TITLE, FREE_LICENSE
from timbres_catalog.models import Candidate, FilePage
from timbres_catalog.parse import parse_category, parse_file_page, parse_title
from timbres_catalog.pipeline import Store, select

FIX = Path(__file__).parent / "fixtures"


def load(name: str) -> tuple[str, str]:
    html = (FIX / f"{name}.html").read_text()
    title = re.search(r"<title>(.*?) - Wikimedia Commons</title>", html).group(1)
    return title, html


def test_parse_category():
    files, nxt = parse_category((FIX / "category_france_1950.html").read_text())
    assert files == ["File:Frimärke med motiv av bröderna Auguste Lumière och Louis Lumière.jpg"]
    assert nxt is None


def test_parse_colnect_file_page():
    title, html = load("file_colnect_brazil")
    p = parse_file_page(title, html)
    assert p.licenses == ["Public domain"]
    assert p.author == "Post of Brazil"
    assert p.info["Face value"] == "0.40 Brazilian cruzeiro"
    assert p.info["Issued on"] == "1954-04-30"
    assert (p.width, p.height) == (369, 223)
    assert p.original_url.startswith("https://upload.wikimedia.org/wikipedia/commons/f/f1/")


def test_parse_titles():
    t = parse_title("File:Stamp of Brazil - 1954 - Colnect 192284 - Baronesa 1852 first locomotive used in Brazil.jpeg")
    assert t.colnect and t.name == "Baronesa 1852 first locomotive used in Brazil"
    s = parse_title("File:The Soviet Union 1961 CPA 2590 stamp (Space. Yuri Gagarin 6k).jpg")
    assert (s.series, s.name, s.face_value, s.catalog_ref) == ("Space", "Yuri Gagarin", "6 kopeck", "CFA/CPA 2590")
    assert parse_title("File:Stamps of Germany (DDR) 1957, MiNr 0602.jpg").catalog_ref == "Michel 0602"


def test_build_stamps_from_fixtures():
    for name, key, year in [("file_belarus", "bielorussie", 1996), ("file_colnect_brazil", "bresil", 1954), ("file_soviet", "urss", 1964)]:
        title, html = load(name)
        s = build_stamp(Candidate(title=title, country=key, year=year, category="x"), parse_file_page(title, html))
        assert s is not None and s.cote_estimated
        assert str(s.image_url).startswith("https://upload.wikimedia.org/wikipedia/commons/thumb/")
        assert "/330px-" in str(s.image_url)
    title, html = load("file_belarus")
    s = build_stamp(Candidate(title=title, country="bielorussie", year=1996, category="x"), parse_file_page(title, html))
    assert s.name == "Olympic weightlifting"
    assert s.face_value == "non indiquée"
    assert "Sports" in s.themes


def test_non_free_license_rejected():
    title, html = load("file_soviet")
    p = parse_file_page(title, html).model_copy(update={"licenses": ["Fair use"]})
    assert build_stamp(Candidate(title=title, country="urss", year=1964, category="x"), p) is None


def test_license_and_exclusions():
    assert FREE_LICENSE.search("CC BY-SA 4.0") and FREE_LICENSE.search("Public domain")
    assert not FREE_LICENSE.search("Fair use")
    assert EXCLUDE_TITLE.search("File:Stamp of Belarus 0260-0264.jpg")
    assert EXCLUDE_TITLE.search("File:FDC 1960 cover.jpg")
    assert not EXCLUDE_TITLE.search("File:1996. Stamp of Belarus 0158.jpg")


def test_face_value_from_category():
    p = FilePage(title="x", licenses=[], categories=["1996 Summer Olympics on stamps", "40 Brazilian centavos (Cr) stamps"])
    assert face_value(p, None) == "40 Brazilian centavos (Cr)"


def test_themes_word_boundaries():
    p = FilePage(title="x", licenses=[], categories=["Portraits of Lenin"])
    assert "Marine" not in themes_for(p, "Lenin portrait")
    assert "Personnages" in themes_for(p, "Lenin portrait")


def test_cote_grows_with_age_and_is_deterministic():
    old, new = estimate_cote(1860, None, "x", "k"), estimate_cote(2000, None, "x", "k")
    assert old > new > 0
    assert estimate_cote(1960, None, "x", "k") == estimate_cote(1960, None, "x", "k")


def test_thumb_keeps_small_originals():
    p = FilePage(title="x", licenses=[], width=200, original_url="https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg")
    assert thumb_url(p) == p.original_url


def test_select_balances_and_dedupes(tmp_path):
    from timbres_catalog.config import COUNTRIES
    store = Store(tmp_path)
    urss = next(c for c in COUNTRIES if c.key == "urss")
    for y in (1960, 1961):
        for i in range(5):
            store.append(store.pool, Candidate(title=f"File:The Soviet Union {y} CPA {y}{i} stamp (X {i}).jpg", country="urss", year=y, category="c").model_dump())
    store.append(store.pool, Candidate(title="File:The Soviet Union 1960 CPA 19600 stamp (X 0) cancelled.jpg", country="urss", year=1960, category="c").model_dump())
    out = select(store, [urss])
    assert len(out) == 10
    assert [c.year for c in out[:4]] == [1960, 1961, 1960, 1961]

import re
from pathlib import Path

from timbres_catalog.build import build_stamp
from timbres_catalog.countries import _RAW, country_for
from timbres_catalog.mass import MassStore, _enrich_order, parse_listing, period_of, to_country
from timbres_catalog.models import Candidate
from timbres_catalog.parse import parse_file_page

FIX = Path(__file__).parent / "fixtures"


def test_parse_gallery_with_dimensions_and_next_page():
    subcats, files, nxt = parse_listing((FIX / "category_ussr_1965.html").read_text())
    assert len(files) == 200
    assert files[0] == {"title": "File:1965 CPA 3175.jpg", "w": 270, "h": 190}
    assert nxt and "%" in nxt          # suite encodée, réutilisée telle quelle dans ?filefrom=


def test_parse_year_subcategories():
    subcats, files, _ = parse_listing((FIX / "category_france_by_year.html").read_text())
    assert "Category:1849 stamps of France" in subcats
    assert not any("Meta categories" in c for c in subcats)    # pas les catégories du pied de page
    assert files == []


def test_country_table():
    keys = [country_for(en).key for en in _RAW]
    assert len(keys) == len(set(keys))
    assert country_for("the Soviet Union").key == "urss"           # clés du petit catalogue conservées
    assert country_for("India").name_fr == "Inde"
    unknown = country_for("the Kingdom of Nowhere")
    assert unknown.name_fr == "Kingdom of Nowhere" and unknown.region == "monde"


def test_periods():
    assert period_of(1849) == ("1840", "1840-1899")
    assert period_of(1965)[0] == "1940"
    assert period_of(2010)[0] == "2000"


def test_build_stamp_for_any_country():
    html = (FIX / "file_soviet.html").read_text()
    title = re.search(r"<title>(.*?) - Wikimedia Commons</title>", html).group(1)
    mc = country_for("the Soviet Union")
    stamp = build_stamp(Candidate(title=title, country=mc.key, year=1965, category="Category:x"), parse_file_page(title, html), to_country(mc))
    assert stamp is not None
    assert stamp.country == "URSS"
    assert stamp.history.startswith(("Timbre d'URSS", "Timbre commémoratif d'URSS"))


def test_enrich_order_is_round_robin(tmp_path):
    pool = [{"title": f"File:{c}{y}{i}.jpg", "en": c, "year": y, "category": "c"} for c in "AB" for y in (1900, 1901) for i in range(2)]
    order = _enrich_order(pool, done={"File:A19000.jpg"})
    assert [r["en"] for r in order[:4]] == ["A", "B", "A", "B"]
    assert [r["year"] for r in order if r["en"] == "B"][:2] == [1900, 1901]
    assert "File:A19000.jpg" not in {r["title"] for r in order}


def test_store_survives_truncated_lines(tmp_path):
    store = MassStore(tmp_path)
    store.append(store.pool, [{"title": "File:a.jpg"}])
    with store.pool.open("a") as f:
        f.write('{"title": "File:b')       # coupure pendant l'écriture
    assert store.jsonl(store.pool) == [{"title": "File:a.jpg"}]


def test_filters_descriptions_and_non_postage():
    from timbres_catalog.build import _BAD_DESC, NOT_POSTAGE

    assert _BAD_DESC.search("This is a digital image I made of a stamp I owned")
    assert _BAD_DESC.search("Country: Belize Series: Native Wildlife Catalog codes: Mi:BZ 1")
    assert not _BAD_DESC.search("First issue of Empire of Brazil in 1843, 30 reis")
    assert NOT_POSTAGE.search("Russia Azerbaijan BAKU District Court fee revenue fiscal")
    assert NOT_POSTAGE.search("Egypt, Interpostal Seal, POSTA EUROPEA")
    assert not NOT_POSTAGE.search("Stamp of Bulgaria, coat of arms, 1879, 1 franc")

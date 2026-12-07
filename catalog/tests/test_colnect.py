import hashlib
import hmac
import json

import pytest

from timbres_catalog import colnect

# Réponse réelle de l'API (field_titles + item 248750, décembre 2026).
FIELDS = ["Name", "Country", "Series", "Catalog Codes", "Issued on", "Expiry date", "Print run", "Variant",
          "FrontPicture", "Score", "Accuracy", "Currency", "FaceValue", "BackPicture", "Format", "Emission",
          "Perforation", "Printing", "Gum", "Paper", "Watermark", "Width", "Height", "Overprint Variant", "Colors",
          "Designers", "Printers", "Issuers", "Tags", "Description"]
ROW = ["Magyar Kir Posta, wmk. 3, perf. 11½x12", "Hungary", "Postage Due : 1903 Magyar Kir. Posta design",
       "Mi:HU P1A, Sn:HU J1, Yt:HU T1, Sg:HU D83", "1903-11-01", "1927-03-31", "12 500 000", 248750, 21025011,
       59.24, "High", "fi - Hungarian fillér", 1, 21091013, "Stamp", "Postage Due", "comb 11½ x 12", "Typography",
       "", "", "Stephan's Crown in Circle Type 2 [Up]", 25, 21, "", "9,65", 4903, 930, "", 3105, ""]
LOOKUPS = {"colors": {9: "Green", 65: "Black"}, "designers": {4903: "Ferenc Helbing"}, "printers": {930: "State Printing Office"}}


class FakeResponse:
    def __init__(self, body, status=200, headers=None):
        self.text = body if isinstance(body, str) else json.dumps(body)
        self.status_code = status
        self.headers = headers or {}

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(self.status_code)


class FakeSession:
    def __init__(self, routes, remaining=100):
        self.routes, self.calls, self.headers, self.remaining = routes, [], {}, remaining

    def get(self, url, headers=None, timeout=None):
        self.calls.append((url, headers))
        self.remaining -= 1
        action = url.split("/api/APP/", 1)[1]
        body = self.routes.get(action, "404 Not Found - please refer to CAPI specs")
        status = 404 if isinstance(body, str) and body.startswith("404") else 200
        return FakeResponse(body, status, {"x-ratelimit-limit": "100", "x-ratelimit-remaining": str(self.remaining),
                                           "x-ratelimit-reset": "1800000000"})


def client(tmp_path, routes, remaining=100):
    s = FakeSession(routes, remaining)
    c = colnect.ColnectClient(colnect.Credentials("APP", "SECRET"), tmp_path / "cache", min_interval=0,
                              session=s, sleep=lambda _: None, clock=lambda: 1_700_000_000)
    return c, s


def test_signature_headers(tmp_path):
    c, s = client(tmp_path, {"field_titles/cat/stamps": FIELDS})
    assert c.get("field_titles/cat/stamps") == FIELDS
    url, headers = s.calls[0]
    assert url == "https://api.colnect.net/en/api/APP/field_titles/cat/stamps"
    expected = hmac.new(b"SECRET", b"/en/api/APP/field_titles/cat/stamps>|<1700000000", hashlib.sha256).hexdigest()
    assert headers == {"Capi-Timestamp": "1700000000", "Capi-Hash": expected}
    assert "SECRET" not in url and c.quota["remaining"] == "99"


def test_cache_and_missing_item(tmp_path):
    c, s = client(tmp_path, {"item/cat/stamps/id/1": ROW})
    assert c.get("item/cat/stamps/id/1") == ROW
    assert c.get("item/cat/stamps/id/1") == ROW
    assert c.get("item/cat/stamps/id/2") is None
    assert len(s.calls) == 2
    for f in (tmp_path / "cache").rglob("*.json"):
        assert "SECRET" not in f.read_text() and "APP" not in f.read_text()


def test_quota_stops_before_limit(tmp_path):
    c, _ = client(tmp_path, {"item/cat/stamps/id/1": ROW}, remaining=6)
    c.get("item/cat/stamps/id/1")          # remaining → 5 = réserve
    with pytest.raises(colnect.QuotaExhausted):
        c.get("item/cat/stamps/id/2")


def test_to_overlay():
    o = colnect.to_overlay(FIELDS, ROW, LOOKUPS)
    assert o == {
        "tirage": 12_500_000,
        "printing": "Typography, dentelure comb 11½ x 12, filigrane Stephan's Crown in Circle Type 2",
        "designer": "Ferenc Helbing",
        "printer": "State Printing Office",
        "catalog_codes": "Mi:HU P1A, Sn:HU J1, Yt:HU T1, Sg:HU D83",
        "issued_on": "1903-11-01",
        "series": "Postage Due : 1903 Magyar Kir. Posta design",
        "face_value": "1 Hungarian fillér",
        "colors": "Green, Black",
        "score": 59.24,
    }
    sans_listes = colnect.to_overlay(FIELDS, ROW)
    assert "designer" not in sans_listes and "colors" not in sans_listes   # jamais un numéro brut
    with pytest.raises(colnect.ColnectError):
        colnect.to_overlay(FIELDS, ROW[:-1])


@pytest.mark.parametrize("raw,n", [("1,500,000", 1_500_000), ("1.5 million", 1_500_000), ("", None),
                                   (0, None), (250000, 250_000), ("ca. 30 000", 30_000), ("unknown", None)])
def test_print_run(raw, n):
    assert colnect.parse_print_run(raw) == n


def test_wanted_ids_and_resumable_sync(tmp_path):
    stamps = [
        {"catalog_ref": "Colnect 7", "cote_eur": 2},
        {"commons_title": "File:Stamp of Hungary - 1916 - Colnect 9 - x.jpg", "cote_eur": 50},
        {"catalog_ref": None, "commons_title": "File:Other.jpg", "cote_eur": 99},
    ]
    assert colnect.wanted_ids(stamps) == [9, 7]
    routes = {"field_titles/cat/stamps": FIELDS, "item/cat/stamps/id/9": ROW, "colors/cat/stamps": [[9, "Green", 10]],
              "designers/cat/stamps": [[4903, "Ferenc Helbing", 12]]}
    c, s = client(tmp_path, routes)
    store = colnect.ColnectStore(tmp_path / "colnect")
    assert colnect.sync(c, store, [9, 7], max_requests=1) == 1     # 9 seulement
    assert colnect.sync(c, store, [9, 7]) == 1                      # reprend : 7 (introuvable)
    overlay = colnect.build_overlay(c, store)
    lookups = {"colors": {9: "Green"}, "designers": {4903: "Ferenc Helbing"}, "printers": {}}
    assert overlay == {"9": colnect.to_overlay(FIELDS, ROW, lookups)}
    assert overlay["9"]["designer"] == "Ferenc Helbing" and "printer" not in overlay["9"]
    st = colnect.status(store, stamps)
    assert st["lus"] == 2 and st["introuvables"] == 1 and st["avec_tirage"] == 1


def test_credentials_from_env_file(tmp_path, monkeypatch):
    monkeypatch.delenv("COLNECT_APP_ID", raising=False)
    monkeypatch.delenv("COLNECT_API_KEY", raising=False)
    env = tmp_path / ".env"
    with pytest.raises(colnect.ColnectError):
        colnect.load_credentials(env)
    env.write_text('# Colnect\nCOLNECT_APP_ID=abc\nCOLNECT_API_KEY="k3y"\n')
    assert colnect.load_credentials(env) == colnect.Credentials("abc", "k3y")


def test_image_url_matches_colnect():
    # URL vérifiée : renvoie bien l'image (HTTP 200) sur i.colnect.net.
    assert colnect.image_url(21025011, "Magyar Kir Posta, wmk. 3, perf. 11½x12") == \
        "https://i.colnect.net/f/21025/011/Magyar_Kir_Posta_wmk_3_perf_11x12.jpg"
    assert colnect.image_url(5, "A", "b") == "https://i.colnect.net/b/0/005/A.jpg"


def _item(face):
    row = list(ROW)
    row[FIELDS.index("FaceValue")] = face
    return row


def test_find_edited_images(tmp_path, monkeypatch):
    monkeypatch.setattr(colnect, "EDITED_SEARCH", {
        "oceanie-1913-tahitienne": ("French Oceania", 1913, ["tahitian"], 10),
        "japon-1948-mikaeri-bijin": ("Japan", 1948, ["beauty"], None),
        "chine-1980-singe": ("China", 1980, ["monkey"], 8),
        "monaco-1955-jules-verne": ("Monaco", 1955, ["verne", "nautilus"], 8),
        "monaco-1969-concours-bouquets": ("Monaco", (1968, 1969), ["bouquet"], 0.40),
    })
    monkeypatch.setattr(colnect, "EDITED_PINS", {"marianne-cocteau-1961": 27275})
    routes = {
        "field_titles/cat/stamps": FIELDS,
        "countries/cat/stamps": [[154, "Monaco", 12000], [44, "China", 300], [45, "China, People's Republic", 9000],
                                 [70, "French Oceania", 400], [99, "Japan", 9000]],
        # Série Tahitienne : seule la 3e fiche vaut 10 c ; la 1re n'a pas de photo.
        "list/cat/stamps/country/70/year/1913": [
            [234290, 1, 2, 0, 0, "Yt:FR-OC 25", "", "Tahitian - Type Lemasson"],
            [234292, 1, 2, 11, 0, "Yt:FR-OC 21", "", "Tahitian - Type Lemasson"],
            [234294, 1, 2, 13, 0, "Yt:FR-OC 25", "", "Tahitian - Type Lemasson"],
        ],
        "item/cat/stamps/id/234292": _item(1),
        "item/cat/stamps/id/234294": _item(0.10),     # 10 c exprimés en francs
        # Le bloc-feuillet est écarté, le timbre seul retenu.
        "list/cat/stamps/country/99/year/1948": [
            [141399, 1, 2, 7, 0, "Mi:JP BL27,Sn:JP 423,Yt:JP BF20,Sg:JP MS515", "Exhibitions", "Beauty Looking Back"],
            [141400, 1, 2, 8, 0, "Mi:JP 428A,Sn:JP 422,Sak:JP C123", "Printed in sheets", "\"Beauty Looking Back\" by Moronobu"],
            [224425, 1, 2, 9, 0, "Mi:JP 428A KB,Sn:JP 422a", "Footnoted", "\"Beauty Looking Back\" by Moronobu"],
        ],
        "list/cat/stamps/country/45/year/1980": [[554, 1, 2, 3, 0, "Mi:CN 1600", "", "Monkey King"],
                                                 [555, 1, 2, 9, 0, "Mi:CN 1584", "", "Year of the Monkey"]],
        "item/cat/stamps/id/555": _item(8),
        "list/cat/stamps/country/154/year/1955": [[901, 1, 2, 5, 0, "Mi:MC 512", "", "Nautilus"]],
        "item/cat/stamps/id/901": _item(15),
        # Bouquets : émis en novembre de l'année précédente.
        "list/cat/stamps/country/154/year/1968": [[777, 1, 2, 6, 0, "Mi:MC 900", "", "International Bouquet Competition"]],
        "list/cat/stamps/country/154/year/1969": [[778, 1, 2, 4, 0, "Mi:MC 950", "", "Faust"]],
        "item/cat/stamps/id/777": _item(0.40),
        # Fiche choisie à la main : nom et photo lus sur la fiche item.
        "item/cat/stamps/id/27275": [{"Name": "Marianne: Jean Cocteau", "FrontPicture": 1234567}.get(f, "") for f in FIELDS],
    }
    c, _ = client(tmp_path, routes)
    store = colnect.ColnectStore(tmp_path / "colnect")
    rep = colnect.find_edited_images(c, store)
    saved = json.loads((tmp_path / "colnect" / "edited-images.json").read_text(encoding="utf-8"))
    assert {k: v["colnect_id"] for k, v in saved.items()} == {
        "marianne-cocteau-1961": 27275, "oceanie-1913-tahitienne": 234294, "japon-1948-mikaeri-bijin": 141400,
        "chine-1980-singe": 555, "monaco-1969-concours-bouquets": 777}
    assert saved["marianne-cocteau-1961"]["url"] == "https://i.colnect.net/f/1234/567/Marianne_Jean_Cocteau.jpg"
    assert rep["candidats"]["monaco-1955-jules-verne"][-1].startswith("✘ non retenu : aucune valeur 8")
    assert rep["candidats"]["oceanie-1913-tahitienne"][1].startswith("✔ 234294 · Tahitian - Type Lemasson · Yt:FR-OC 25 · valeur 0.1")
    assert saved["chine-1980-singe"]["url"] == "https://i.colnect.net/f/0/009/Year_of_the_Monkey.jpg"
    assert saved["chine-1980-singe"]["source"] == "https://colnect.com/en/stamps/stamp/555-Year_of_the_Monkey"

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

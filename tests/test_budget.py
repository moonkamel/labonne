import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent / "tools/textures"))
from budget import CARTE_MAX, MO, plan

def test_heavy_map_is_brought_under_the_limit_and_light_map_untouched():
    I = {f"a{i}": dict(w=256, h=256, kind="map", uses=[f"maps/lourde.bsp/t{i}"] + (["maps/legere.bsp/t0"] if i == 0 else [])) for i in range(100)}
    F = plan(I)
    assert sum(256 * 256 * F[k, u] ** 2 * MO for k, u in F if "lourde" in u) <= CARTE_MAX
    assert F["a0", "maps/legere.bsp/t0"] == 4

def test_close_things_are_sharper_than_props():
    t = lambda u, w=256: plan({"k": dict(w=w, h=w, kind="mdl", uses=[u])})["k", u]
    assert t("models/player/alien1/alien1/skin", 512) == 4 and t("models/v_mg/gun") == 4
    assert t("models/b_armory/x") == 2 and t("models/v_mg/hands") == 2 and t("models/player/skin", 512) == 2

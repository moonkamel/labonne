import subprocess, sys
from pathlib import Path
SCRIPT = Path(__file__).parent.parent / "tools/movetrace/movecompare.py"
HEAD = "scenario,tick,x,y,z,vx,vy,vz,onground\n"
def rows(n=50, sc=("marine_course", "skulk_mur"), dx=0.0, dv=0.0):
    return HEAD + "".join(f"{s},{t},{t*2.5+(dx if t==40 else 0)},1,2,{250+(dv if t==40 else 0)},0,0,1\n" for s in sc for t in range(n))
def cmp(tmp, a, b):
    (tmp/"a").write_text(a); (tmp/"b").write_text(b)
    return subprocess.run([sys.executable, SCRIPT, tmp/"a", tmp/"b"], capture_output=True, text=True).returncode
def test_identical_passes(tmp_path): assert cmp(tmp_path, rows(), rows()) == 0
def test_small_gap_passes(tmp_path): assert cmp(tmp_path, rows(), rows(dx=.09, dv=.09)) == 0
def test_position_drift_fails(tmp_path): assert cmp(tmp_path, rows(), rows(dx=.11)) == 1
def test_speed_drift_fails(tmp_path): assert cmp(tmp_path, rows(), rows(dv=.11)) == 1
def test_length_mismatch_fails(tmp_path): assert cmp(tmp_path, rows(), rows(49)) == 1
def test_empty_fails(tmp_path): assert cmp(tmp_path, HEAD, HEAD) == 1
def test_missing_scenario_fails(tmp_path): assert cmp(tmp_path, rows(), rows(sc=("marine_course",))) == 1
def test_player_that_never_moves_fails(tmp_path):
    still = HEAD + "".join(f"marine_course,{t},1,1,2,0,0,0,1\n" for t in range(50)); assert cmp(tmp_path, still, still) == 1

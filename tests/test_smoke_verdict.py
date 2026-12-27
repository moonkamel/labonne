import subprocess, sys
from pathlib import Path
SCRIPT = Path(__file__).parent.parent / "scripts/smoke_verdict.py"
BOTS = "map     :  ns_eclipse at: 0 x, 0 y, 0 z\n" + "".join(f'[15:43:05] #{i:2} "[BOT]B{i}" {i} BOT   0 00:30    0    0\n' for i in range(1, 13)) + "0 users\n"
END = "NSR-SMOKE: exit=0 seconds=60 wanted=60\n"

def run(tmp_path, text):
    f = tmp_path / "s.log"; f.write_text(text)
    return subprocess.run([sys.executable, SCRIPT, f], capture_output=True, text=True)

def test_clean_log_passes(tmp_path):
    r = run(tmp_path, BOTS + "Server shutdown\n" + END); assert r.returncode == 0, r.stdout

def test_empty_log_fails(tmp_path):
    assert run(tmp_path, "").returncode == 1

def test_no_bots_fails(tmp_path):
    r = run(tmp_path, "Loading map\n" + END); assert r.returncode == 1 and "bots" in r.stdout

def test_crash_log_fails(tmp_path):
    for bad in ("Ver: Xash3D FWGS\nCrash: signal 11, err 0\n", "Host_Error: out of edicts\n", "Sys_Error: x\n"):
        assert run(tmp_path, BOTS + bad + END).returncode == 1

def test_early_stop_fails(tmp_path):
    for end in ("", "NSR-SMOKE: exit=139 seconds=60 wanted=60\n", "NSR-SMOKE: exit=0 seconds=12 wanted=60\n"):
        assert run(tmp_path, BOTS + end).returncode == 1

def test_bots_gone_at_the_end_fails(tmp_path):
    empty = "map     :  ns_eclipse at: 0 x, 0 y, 0 z\n0 users\n"
    assert run(tmp_path, BOTS + empty + END).returncode == 1

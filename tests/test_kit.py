import struct, subprocess, zipfile
from pathlib import Path
import pytest
ROOT = Path(__file__).parent.parent

def exe(data):
    pe = struct.unpack_from("<I", data, 60)[0]
    return pe, struct.unpack_from("<H", data, pe + 22)[0]

def test_kit_program_may_use_4_gb_and_is_otherwise_the_official_one():
    if not (ROOT / "work/xash-official/xash3d.exe").exists(): pytest.skip("programme officiel non téléchargé")
    subprocess.run(["bash", ROOT / "scripts/make-kit.sh"], check=True, capture_output=True)
    z = zipfile.ZipFile(ROOT / "out/kit/NSRemastered-kit.zip")
    ours, official = z.read("NSRemastered-kit/xash3d/xash3d.exe"), (ROOT / "work/xash-official/xash3d.exe").read_bytes()
    pe, flags = exe(ours)
    assert flags & 0x20
    assert [i for i in range(len(official)) if ours[i] != official[i]] == [pe + 22] and len(ours) == len(official)
    assert "4 Go" in z.read("NSRemastered-kit/xash3d/SOURCE-Xash3D.txt").decode()

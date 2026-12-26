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

def test_kit_contains_the_new_renderer_and_its_source():
    if not (ROOT / "work/xash-official/xash3d.exe").exists() or not (ROOT / "out/ref_nsr.dll").exists(): pytest.skip("nouveau rendu non compilé")
    subprocess.run(["bash", ROOT / "scripts/make-kit.sh"], check=True, capture_output=True)
    z = zipfile.ZipFile(ROOT / "out/kit/NSRemastered-kit.zip")
    dll = z.read("NSRemastered-kit/xash3d/ref_nsr.dll")
    pe = struct.unpack_from("<I", dll, 60)[0]
    assert struct.unpack_from("<H", dll, pe + 4)[0] == 0x14c and b"GetRefAPI" in dll   # 32 bits, comme le jeu
    assert z.read("NSRemastered-kit/xash3d/ref_nsr.patch") == (ROOT / "tools/essai-rendu/ref_nsr.patch").read_bytes()
    assert "ref_nsr.patch" in z.read("NSRemastered-kit/xash3d/SOURCE-Xash3D.txt").decode()

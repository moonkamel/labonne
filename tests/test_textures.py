"""Vérifie la conversion des textures du kit avec Mono (même API que Windows PowerShell)."""
import shutil, subprocess
from pathlib import Path
import pytest
np = pytest.importorskip("numpy"); Image = pytest.importorskip("PIL.Image")
KIT = Path(__file__).parent.parent / "kit/Textures.cs"
MAIN = 'class P{static int Main(string[] a){try{System.Console.Write(NsrTextures.Convert(a[0],a[1]));return 0;}catch(System.Exception e){System.Console.Write(e);return 1;}}}'

@pytest.fixture(scope="module")
def exe(tmp_path_factory):
    if not shutil.which("mcs"): pytest.skip("mono absent")
    d = tmp_path_factory.mktemp("cs"); (d / "p.cs").write_text(MAIN)
    subprocess.run(["mcs", "-langversion:5", "-r:System.Drawing", f"-out:{d}/p.exe", KIT, d / "p.cs"], check=True)
    return d / "p.exe"

def convert(exe, pack, dest):
    return subprocess.run(["mono", exe, pack, dest], capture_output=True, text=True)

def make_pack(p, line):
    (p / "images").mkdir(parents=True)
    y, x = np.mgrid[0:16, 0:32]
    a = np.dstack([x * 8, y * 16, x * 0 + 90, np.where(x < 16, 255, 0)]).astype(np.uint8)
    Image.fromarray(a).save(p / "images/a.png"); Image.fromarray(a[..., :3]).save(p / "images/b.jpg", quality=98, subsampling=0)
    (p / "liste.txt").write_text(line); return a

def test_convertit_et_copie_a_chaque_emplacement(exe, tmp_path):
    a = make_pack(tmp_path / "pack", "a.png|maps/x.bsp/{grille|common/{grille\nb.jpg|models/v_mg/hands\n")
    r = convert(exe, tmp_path / "pack", tmp_path / "out")
    assert (r.returncode, r.stdout) == (0, "3")
    for f in ("maps/x.bsp/{grille.tga", "common/{grille.tga"):
        im = Image.open(tmp_path / "out" / f); assert im.mode == "RGBA"
        assert (np.asarray(im)[..., 3] == a[..., 3]).all(); assert (np.asarray(im)[:, :16] == a[:, :16]).all()
    assert abs(np.asarray(Image.open(tmp_path / "out/models/v_mg/hands.tga")).astype(int) - a[..., :3]).mean() < 4

def test_refuse_un_chemin_hors_du_dossier(exe, tmp_path):
    make_pack(tmp_path / "pack", "b.jpg|../../dehors")
    assert convert(exe, tmp_path / "pack", tmp_path / "o/p").returncode == 1
    assert not list(tmp_path.glob("**/dehors.tga"))

def test_eclaircit_comme_le_moteur_les_images_opaques_seulement(exe, tmp_path):
    # Xash3D applique texgamma/gamma (2.0/2.95 avec NS) aux images d'origine opaques, jamais à leurs remplaçantes
    a = make_pack(tmp_path / "pack", "a.png|ns/materials/common/{grille\nc.png|ns/materials/common/mur|ns_addon/gfx/env/ciel_up\n")
    Image.fromarray(a[..., :3]).save(tmp_path / "pack/images/c.png")
    r = convert(exe, tmp_path / "pack", tmp_path / "out"); assert (r.returncode, r.stdout) == (0, "3")
    lit = lambda f: np.asarray(Image.open(tmp_path / "out" / f))[..., :3]
    attendu = (np.power(a[..., :3] / 255.0, 2 / 2.95) * 255).astype(np.uint8)
    assert (lit("ns/materials/common/mur.tga") == attendu).all()
    assert (lit("ns_addon/gfx/env/ciel_up.tga") == a[..., :3]).all()
    assert (lit("ns/materials/common/{grille.tga")[:, :16] == a[:, :16, :3]).all()

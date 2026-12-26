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

def test_compresse_les_grandes_images_pour_le_nouveau_rendu(exe, tmp_path):
    """À côté du .tga, un .dds avec toutes ses réductions ; le relief n'a plus besoin que d'un petit .tga pour les hauteurs."""
    p = tmp_path / "pack"; (p / "images").mkdir(parents=True)
    y, x = np.mgrid[0:256, 0:512]
    a = np.dstack([x // 2, y, 128 + 0 * x]).astype(np.uint8); Image.fromarray(a).save(p / "images/c.png")
    y, x = np.mgrid[0:512, 0:512]
    n = np.dstack([x // 2, y // 2, 60 + 0 * x, 1 + x // 3]).astype(np.uint8); Image.fromarray(n).save(p / "images/c_nsr.png")
    Image.fromarray(a[:64, :64]).save(p / "images/petit.png")
    (p / "liste.txt").write_text("c.png|ns/materials/m/c\nc_nsr.png|ns/materials/m/c_nsr\npetit.png|ns/materials/m/petit\n")
    m = tmp_path / "out/ns/materials/m"; m.mkdir(parents=True); (m / "petit.dds").write_bytes(b"vieux")
    r = convert(exe, p, tmp_path / "out"); assert r.returncode == 0, r.stdout
    tga = np.asarray(Image.open(m / "c.tga").convert("RGB")).astype(int); dds = Image.open(m / "c.dds")
    assert dds.size == (512, 256) and abs(np.asarray(dds.convert("RGB")).astype(int) - tga).mean() < 2.5
    size = sum(max(1, (max(1, 512 >> i) + 3) // 4) * max(1, (max(1, 256 >> i) + 3) // 4) * 8 for i in range(10))
    assert (m / "c.dds").stat().st_size == 128 + size
    # relief : brillance, pente y, hauteur, pente x
    d = np.asarray(Image.open(m / "c_nsr.dds").convert("RGBA")).astype(int); w = n.astype(int)
    assert all(abs(d[..., i] - w[..., j]).mean() < 4 for i, j in ((0, 2), (1, 1), (2, 3), (3, 0)))
    h = Image.open(m / "c_nsr.tga"); assert h.size == (256, 256)
    assert abs(np.asarray(h)[..., 3].astype(int) - w[::2, ::2, 3]).mean() < 2
    assert not (m / "petit.dds").exists()

def test_calcule_le_relief_des_murs(exe, tmp_path):
    """Un joint sombre peint sur un mur devient un creux ; l'aplat reste plat ; ni les décalcomanies ni les images découpées n'en ont."""
    p = tmp_path / "pack"; (p / "images").mkdir(parents=True)
    a = np.full((256, 512, 3), 130, np.uint8); a[:, 200:212] = 25
    Image.fromarray(a).save(p / "images/mur.png"); Image.fromarray(np.dstack([a, a[..., 0]])).save(p / "images/trou.png")
    (p / "liste.txt").write_text("mur.png|ns/materials/common/mur|ns/materials/maps/x.bsp/mur|ns/materials/decals/mur\ntrou.png|ns/materials/common/{trou\n")
    r = convert(exe, p, tmp_path / "out"); assert (r.returncode, r.stdout) == (0, "4"), r.stdout
    m = tmp_path / "out/ns/materials"
    d = np.asarray(Image.open(m / "common/mur_nsr.dds").convert("RGBA")).astype(int)   # brillance, pente y, hauteur, pente x
    assert d.shape == (256, 512, 4) and (m / "maps/x.bsp/mur_nsr.dds").exists()
    assert d[:, 204:208, 2].mean() < d[:, 100:110, 2].mean() - 40
    assert abs(d[:, 60:120, 3].mean() - 128) < 2 and abs(d[:, 60:120, 1].mean() - 128) < 2
    left, right = d[:, 197:202, 3].mean() - 128, d[:, 210:215, 3].mean() - 128
    assert left < -8 and right > 8
    assert not list(m.glob("**/*trou_nsr*")) and not list(m.glob("decals/*_nsr*")) and not list(m.glob("**/*_nsr.tga"))

def test_murs_en_pleine_taille(exe, tmp_path):
    """Pack « textures-cartes » : image compressée en pleine taille, image .tga de secours réduite de moitié (mémoire)."""
    p = tmp_path / "textures-cartes"; (p / "images").mkdir(parents=True)
    Image.new("RGB", (1024, 512), (90, 100, 110)).save(p / "images/m.png")
    (p / "liste.txt").write_text("m.png|ns/materials/common/m\n")
    assert convert(exe, p, tmp_path / "out").returncode == 0
    m = tmp_path / "out/ns/materials/common"
    assert Image.open(m / "m.dds").size == (1024, 512) and Image.open(m / "m_nsr.dds").size == (1024, 512)
    assert Image.open(m / "m.tga").size == (512, 256)

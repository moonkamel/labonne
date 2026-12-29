"""Cartes en volume : un cube et un tuyau à 8 pans, dans une carte fabriquée ici, passés au calcul du moteur (gl_volume.c)."""
import math
import re
import struct
import subprocess
from pathlib import Path

import pytest

RENDU = Path(__file__).parents[1] / "tools/essai-rendu"


def sources(dossier):
    """Sort gl_volume.c et .h du correctif : ce sont des fichiers entiers."""
    for bloc in re.split(r"^diff -ruN .*\n", (RENDU / "ref_nsr.patch").read_text(), flags=re.M):
        m = re.search(r"^\+\+\+ b/ref/gl/(gl_volume\.[ch])", bloc, re.M)
        if m:
            corps = bloc.split("\n@@", 1)[1].split("\n")[1:]
            (dossier / m[1]).write_text("\n".join(l[1:] for l in corps if l.startswith("+")) + "\n")


def carte(prismes):
    """BSP réduit à ce que lit volume.c. Un prisme : (centre x, rayon, nombre de pans, hauteur)."""
    sommets, cotes, liens, faces, plans = [], [(0, 0)], [], [], []
    for x, r, n, h in prismes:
        bas = [(x + r * math.cos(2 * math.pi * (k + .5) / n), r * math.sin(2 * math.pi * (k + .5) / n)) for k in range(n)]
        tours = [([(*p, 0) for p in bas], (0, 0, -1)), ([(*p, h) for p in bas[::-1]], (0, 0, 1))]
        for k in range(n):
            a, b = bas[k], bas[(k + 1) % n]
            t = 2 * math.pi * (k + 1) / n
            tours.append(([(*b, 0), (*a, 0), (*a, h), (*b, h)], (math.cos(t), math.sin(t), 0)))
        for tour, normale in tours:
            plans.append(struct.pack("<4fi", *normale, sum(u * v for u, v in zip(normale, tour[0])), 0))
            premier = len(liens)
            for k in range(len(tour)):
                liens.append(len(cotes))
                cotes.append((len(sommets) + k, len(sommets) + (k + 1) % len(tour)))
            sommets += tour
            faces.append(struct.pack("<hhihh4Bi", len(plans) - 1, 0, premier, len(tour), 0, 0, 0, 0, 0, 0))
    lumps = [b""] * 15
    lumps[1], lumps[7] = b"".join(plans), b"".join(faces)
    lumps[2] = struct.pack("<ii", 1, 8) + b"mur".ljust(40, b"\0")
    lumps[3] = b"".join(struct.pack("<3f", *s) for s in sommets)
    lumps[6] = struct.pack("<8fii", 1, 0, 0, 0, 0, 0, 1, 0, 0, 0)
    lumps[12], lumps[13] = b"".join(struct.pack("<HH", *c) for c in cotes), struct.pack(f"<{len(liens)}i", *liens)
    lumps[14] = struct.pack("<9f7i", *[0] * 9, 0, 0, 0, 0, 0, 0, len(faces))
    entete, corps = struct.pack("<i", 30), b""
    for l in lumps:
        entete += struct.pack("<ii", 124 + len(corps), len(l))
        corps += l + b"\0" * (-len(l) % 4)
    return entete + corps


@pytest.fixture(scope="module")
def essai(tmp_path_factory):
    d = tmp_path_factory.mktemp("volume")
    sources(d)
    subprocess.run(["gcc", "-O1", "-w", f"-I{d}", "-o", d / "essai", RENDU / "volume.c", d / "gl_volume.c", "-lm"], check=True)

    def lance(*prismes):
        (d / "x.bsp").write_bytes(carte(prismes))
        r = subprocess.run([d / "essai", d / "x.bsp"], capture_output=True, text=True)
        assert r.returncode == 0, r.stdout
        return {k: float(v) for k, v in re.findall(r"(aretes|courbes|max|depasse|aire|retournes|ecarts) +([\d.]+)", r.stdout)}
    return lance


def test_cube_arrondi_vers_l_interieur(essai):
    r = essai((0, 40, 4, 60))
    assert (r["aretes"], r["courbes"]) == (12, 0)
    assert 1 < r["max"] < 1.5  # arrondi de 3 unités sur un angle droit
    assert r["depasse"] == r["aire"] == r["retournes"] == r["ecarts"] == 0


def test_tuyau_a_huit_pans(essai):
    r = essai((0, 16, 8, 100), (200, 40, 4, 60))
    assert (r["aretes"], r["courbes"]) == (8 + 16 + 12, 8)
    assert r["max"] <= 2.1
    assert r["depasse"] == r["aire"] == r["retournes"] == r["ecarts"] == 0


def test_tres_petite_piece_laissee_telle_quelle(essai):
    assert essai((0, .4, 4, .5))["aretes"] == 0

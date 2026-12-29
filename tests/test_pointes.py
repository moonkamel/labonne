"""Une pyramide devient une pointe ronde : même bout, même longueur, section régulière (tools/sculpture/pointes.py)."""
import sys
from pathlib import Path

import pytest

np = pytest.importorskip("numpy")
pytest.importorskip("scipy")
sys.path.insert(0, str(Path(__file__).parents[1] / "tools/sculpture"))
pytest.importorskip("outils")
from pointes import pointes  # noqa: E402


def pyramide(pans=4, longueur=30.0, rayon=4.0, tours=4):
    a = np.arange(pans) * 2 * np.pi / pans
    X = np.r_[[[0, 0, 0.0]], np.c_[rayon * np.cos(a), rayon * np.sin(a), np.full(pans, longueur)]]
    F = np.array([[0, 1 + i, 1 + (i + 1) % pans] for i in range(pans)])
    S, f = X, F
    for _ in range(tours):
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
        u, k = np.unique(e, axis=0, return_inverse=True)
        p, q, r = k.ravel().reshape(3, -1) + len(S)
        S = np.r_[S, S[u].mean(1)]
        A, B, C = f.T
        f = np.concatenate([np.stack(t, 1) for t in ((A, p, r), (p, B, q), (r, q, C), (p, q, r))])
    return X, F, S, f


def irregularite(S, bas, haut):
    k = (S[:, 2] > bas) & (S[:, 2] < haut)
    r = np.hypot(S[k, 0], S[k, 1]) / S[k, 2]
    return r.std() / r.mean()


def test_pyramide_devient_ronde():
    X, F, S, f = pyramide()
    T, _, calme, info = pointes(S, f, X, F, np.ones(len(S)))
    assert len(info) == 1
    assert np.allclose(T[0], S[0], atol=0.05)
    assert irregularite(T, 8, 20) < 0.6 * irregularite(S, 8, 20)
    assert calme[0] > 0.95 and np.isfinite(T).all()


def test_sans_ivoire_rien_ne_bouge():
    X, F, S, f = pyramide()
    T, _, calme, info = pointes(S, f, X, F, np.zeros(len(S)))
    assert not info and not calme.any() and np.array_equal(T, S)

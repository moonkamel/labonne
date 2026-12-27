"""garde l'axe (Cam) de chaque scène, pour placer des caméras sans réécrire les fichiers"""
import scene, importlib, io, contextlib
AXES = {}
_e = scene.Scene.ecrit; _c = scene.Cam.ecrit; _p = scene.Cam.plan
def note(s): AXES[s.nom] = scene.Cam(s); return s
scene.Scene.ecrit = note; scene.Cam.ecrit = lambda s: s; scene.Cam.plan = lambda s, *a: s
for m in ('scenes1', 'scenes2', 'scenes3', 'scenes4'):
    try: importlib.import_module(m)
    except ModuleNotFoundError as e:
        if m not in str(e): raise
scene.Scene.ecrit = _e; scene.Cam.ecrit = _c; scene.Cam.plan = _p

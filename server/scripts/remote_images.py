"""Complète images.json avec des images Commons affichées à distance (sans téléchargement).

Pour chaque timbre de image-choices.json sans image locale, lit la page File: (chemin
autorisé par robots.txt), vérifie la licence et enregistre l'URL de la vignette 330 px,
l'auteur et la licence. Usage : python server/scripts/remote_images.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "catalog"))

from timbres_catalog.build import free_license, thumb_url  # noqa: E402
from timbres_catalog.http import PoliteClient, wiki_url  # noqa: E402
from timbres_catalog.parse import parse_file_page  # noqa: E402

CHOICES = ROOT / "server/scripts/image-choices.json"
IMAGES = ROOT / "server/prisma/data/images.json"


def main() -> None:
    choices = json.loads(CHOICES.read_text())
    images = json.loads(IMAGES.read_text())
    client = PoliteClient()
    for slug, title in choices.items():
        if slug in images:
            continue
        r = client.get(wiki_url(title))
        if r is None:
            print("absent", slug, title)
            continue
        page = parse_file_page(title, r.text)
        lic = free_license(page)
        url = thumb_url(page)
        if not lic or not url:
            print("licence non libre", slug, page.licenses)
            continue
        images[slug] = {"url": url, "author": page.author or "Auteur inconnu", "license": lic, "source": wiki_url(title), "commonsTitle": title}
        print("ok", slug, lic)
    IMAGES.write_text(json.dumps(images, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()

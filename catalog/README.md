# Catalogue étendu — pipeline Wikimedia Commons

Construit environ **1 000 fiches de timbres** pour Timbres Masters à partir de
[Wikimedia Commons](https://commons.wikimedia.org), uniquement avec des images sous licence libre
(domaine public, CC0, CC BY, CC BY-SA). Résultat : `server/prisma/data/catalog.json`, lu par le seed.

## Utilisation

```bash
cd catalog
pip install -e '.[dev]'
python -m timbres_catalog all          # harvest → enrich → export (reprenable)
python -m timbres_catalog export       # régénérer les fichiers à partir de l'état existant
python -m timbres_catalog enrich --countries urss,inde --max-requests 200
pytest
cd ../server && npm run db:seed
```

L'état intermédiaire est dans `catalog/data/` (ignoré par git) : `pool.jsonl` (fichiers repérés),
`harvested.json` (catégories lues), `enriched.jsonl` (fiches acceptées), `rejects.jsonl` (écartés, avec raison).
On peut interrompre la commande à tout moment et la relancer : rien n'est refait.
`data/stamps.json` et `data/stamps.csv` sont les exports complets.

## Étapes

1. **harvest** — pour chaque pays de `config.py`, ~30 années échantillonnées ; lit la page
   `Category:<année> stamps of <pays>` et garde les fichiers qui ne sont ni enveloppes, ni blocs, ni feuilles,
   ni versos, ni séries entières (`EXCLUDE_TITLE`).
2. **select** — ordre de traitement équilibré (tour de rôle entre années, puis entre pays), doublons écartés
   (même numéro CPA / Michel / Colnect), réserve de 60 % au-delà du quota.
3. **enrich** — lit la page `File:` de chaque candidat jusqu'à atteindre le quota du pays : licence
   (rejet si non libre), auteur, description, catégories, dimensions, URL de l'original, et pour les imports
   Colnect les champs fiables (date d'émission, valeur faciale, série, type d'émission, codes catalogue).
   Les champs Colnect peu fiables (tirage, couleurs, filigrane…) sont ignorés.
4. **export** — validation pydantic (`CatalogStamp`), puis JSON/CSV et `catalog.json` pour le serveur.

## Fiches

- **Nom** : titre Colnect, description CPA (URSS), description anglaise du fichier, sujet d'une catégorie
  « … on stamps », sinon « Timbre <pays> <année> (<référence>) ». Les noms restent dans la langue de la source.
- **Fiche courte** générée en français *uniquement* à partir des données lues : aucune phrase inventée.
- **Thèmes** : mots-clés des catégories Commons et des thèmes Colnect → thèmes du jeu (Faune, Sports, Espace…).
- **Cote estimée** : ordre de grandeur selon l'âge (0,6 € à 120 €), ×1,3 pour les commémoratifs,
  ×1,5 pour taxe/service, ±25 % déterministe. Marquée `cote_estimated: true` et affichée comme telle dans le jeu.
  La rareté du jeu en découle (surtout Commun / Peu commun, quelques Rares pour les plus anciens).
- **Image** : vignette Commons de 330 px (250 px ou l'original si l'image est plus petite), chargée directement
  depuis `upload.wikimedia.org` ; auteur, licence et lien vers la page source sont affichés dans la fiche.

## Respect de la source

- Seules les pages `/wiki/Category:…` et `/wiki/File:…` sont lues ; `robots.txt` est vérifié avant chaque requête
  (l'API `/w/api.php` et `/w/index.php` sont interdites aux robots et ne sont **pas** utilisées).
- Une requête toutes les 2,5 s au plus, User-Agent identifiable, recul automatique sur 429/5xx (`Retry-After`).
- Licences acceptées : domaine public, CC0, CC BY, CC BY-SA ; l'attribution est conservée pour chaque image.
- Note : l'ancien script `server/scripts/fetch_images.py` (images des 70 timbres édités) recherchait des fichiers via
  `/w/index.php`, chemin interdit par `robots.txt` ; il ne doit plus être utilisé pour des recherches —
  préférez renseigner `image-choices.json` à la main.

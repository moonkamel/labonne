# Catalogue étendu — pipeline Wikimedia Commons

Construit environ **1 000 fiches de timbres** pour Philadex à partir de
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

## Collecte massive (objectif 100 000 timbres)

Le petit catalogue ci-dessus (≈ 1 000 timbres, versionné) sert de base. Pour aller jusqu'à ~100 000 timbres,
la collecte massive parcourt **tous les pays** de Commons (186 au dernier passage) et **toutes leurs années** :

```bash
cd catalog
pip install -e .                                   # (Windows : py -m pip install -e .)
python -m timbres_catalog mass                     # (Windows : py -m timbres_catalog mass)
python -m timbres_catalog mass --phase status      # où en est-on ? (dans un autre terminal)
cd ../server && npm run db:seed                    # importe ce qui est prêt, à tout moment
```

- **Durée** : à une requête par seconde, compter ~2 jours pour 100 000 timbres (une page lue par timbre, plus
  les rejets). La commande est **reprenable** : on peut fermer le terminal ou éteindre l'ordinateur et la relancer,
  rien n'est refait. `--interval 2` pour ralentir, `--target 20000` pour viser moins.
- **Par cycles** : ~600 pages de catégories listées, puis ~1 500 fiches enrichies, puis export. Le jeu peut donc
  importer des timbres dès la première heure (`npm run db:seed`), et chaque nouveau seed ajoute les suivants.
- **État** dans `catalog/data/mass/` (non versionné, plusieurs centaines de Mo) ; le résultat est
  `catalog/data/mass/catalog-full.jsonl.gz`, lu automatiquement par le seed (ou chemin donné par `CATALOG_FULL`).
- **Étapes** : `discover` (« Stamps by year by country » → catégories d'année de chaque pays) → `list` (galeries
  des catégories, avec vignette et dimensions, page par page via `?filefrom=`) → `enrich` (page `File:` : licence,
  auteur, infos Colnect ; tour de rôle entre pays puis années) → `export`.
- **Dans le jeu** : albums « Pays · période » (1840–1899, 1900–1939, 1940–1969, 1970–1999, depuis 2000), région
  (Europe, Afrique, Asie & Moyen-Orient, Amériques, Océanie) pour les boosters régionaux, et **rareté relative** :
  la cote n'étant qu'une estimation d'après l'âge, les timbres du catalogue sont classés entre eux
  (0,5 % légendaires, 2 % épiques, 8 % rares, 25 % peu communs, le reste communs).
- Noms des pays en français et régions : `timbres_catalog/countries.py` (un pays absent garde son nom anglais).
- Même politesse que ci-dessous : `/wiki/Category:` et `/wiki/File:` seulement, `robots.txt` vérifié, recul sur 429.

## Enrichissement Colnect (clé CAPI)

Plus de la moitié des timbres Commons sont des imports Colnect (« Stamp of Hungary - 1916 - Colnect 248750 - … ») :
leur fiche Colnect apporte **tirage, impression, dentelure, papier, références Michel / Yvert / SG / Scott,
date d'émission, valeur faciale**. (L'API Colnect ne donne pas de cote : la cote reste une estimation.)

1. Crée `catalog/.env` (ignoré par git, ne le partage pas) :
   ```
   COLNECT_APP_ID=ton_app_id
   COLNECT_API_KEY=ta_cle_secrete
   ```
2. Puis :
   ```bash
   py -m timbres_catalog colnect --phase probe    # vérifie la clé, affiche les champs, le quota, une fiche d'exemple
   py -m timbres_catalog colnect                  # lit les fiches (les mieux cotées d'abord), écrit l'overlay
   py -m timbres_catalog colnect --phase status   # combien de timbres enrichis
   cd ../server && npm run db:seed                # applique l'enrichissement
   ```

- Une requête signée par timbre (`item/cat/stamps/id/N`, HMAC-SHA256 avec la clé), une par seconde, **cache disque**
  (`data/colnect/cache/`) : rien n'est redemandé. La commande s'arrête d'elle-même avant la fin du quota annoncé par
  Colnect (`x-ratelimit-remaining`) et **reprend** là où elle s'était arrêtée au lancement suivant.
- Sortie : `data/colnect/overlay.json` (id Colnect → champs), lue par le seed (chemin modifiable : `CATALOG_COLNECT`).
  Elle complète les fiches sans écraser ce que Commons fournit déjà, et la source devient « …, d'après Colnect ».
- La clé n'est écrite nulle part (ni cache, ni journaux, ni fichiers produits).
- **Photos des timbres édités** : `py -m timbres_catalog colnect --phase images` cherche sur Colnect (pays + année +
  mots-clés, `EDITED_SEARCH` dans `colnect.py`) une photo pour les 14 timbres édités sans photo libre, et affiche les
  3 meilleurs candidats de chacun. Résultat : `data/colnect/edited-images.json`, utilisé par le seed uniquement pour
  ces timbres (les photos Commons restent prioritaires). Les images restent hébergées par Colnect (`i.colnect.net`),
  créditées « © Colnect » avec un lien vers la fiche. À n'utiliser que si les conditions de ta clé CAPI l'autorisent.

## Étapes (petit catalogue)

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

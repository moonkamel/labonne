# 📮 Philadex

Jeu de collection de cartes basé sur des **timbres réels**, sur le principe de WikiMasters : un catalogue philatélique (cote, tirage, année) est transformé en cartes à collectionner dont la **rareté est calculée à partir de ces données objectives**. Chaque carte possède une **fiche historique** documentée (80 à 200 mots, source, anecdote).

Application web mobile-first : React + Vite + TypeScript + Tailwind + Framer Motion côté client, Express + Prisma + SQLite côté serveur.

## Démarrage rapide

```bash
npm run setup   # installe les dépendances, crée la base SQLite et la remplit (70 timbres édités + catalogue étendu)
npm run dev     # API sur http://localhost:4000, front sur http://localhost:5173
```

Ouvrez http://localhost:5173 et créez un compte : 500 pièces et 3 boosters gratuits sont offerts.

Autres commandes :

| Commande | Effet |
| --- | --- |
| `npm test` | Tests Vitest du serveur (22) et du client (7) |
| `npm run build` | Vérification TypeScript du serveur et build de production du client |
| `npm --prefix server run db:seed` | Relance le seed (idempotent, upsert par slug) |
| `npm --prefix server run db:reset` | Supprime **toutes** les données et reseede |

Configuration du serveur : `server/.env` (copié depuis `server/.env.example`) : `DATABASE_URL`, `JWT_SECRET`, `PORT`.

## Structure

```
.
├── package.json              # scripts racine (setup, dev, test, build)
├── server/
│   ├── prisma/
│   │   ├── schema.prisma     # Stamp, User, UserStamp, Booster, Album, AlbumClaim, TradeOffer, Listing, Wish, Activity
│   │   ├── seed.ts           # seed : timbres, albums, boosters, bots du marché
│   │   └── data/             # données philatéliques (france, colonies, monaco, international, themes)
│   ├── src/
│   │   ├── app.ts / index.ts # application Express
│   │   ├── lib/rarity.ts     # calcul objectif de la rareté + probabilités de tirage
│   │   ├── services/         # tirage pondéré, échanges et Bourse simulés, transferts, vignettes SVG
│   │   ├── routes/           # auth, stamps, boosters, collection/albums/souhaits, market (échanges), exchange (Bourse)
│   │   └── middleware/auth.ts# JWT
│   └── tests/                # Vitest + Supertest (base SQLite de test dédiée)
├── catalog/                  # pipeline Python : catalogue étendu depuis Wikimedia Commons (voir catalog/README.md)
└── client/
    └── src/
        ├── pages/            # Login, Shop, Collection, Albums, Bourse, Trades (échanges)
        ├── components/       # StampCard, StampModal (fiche historique), BoosterOpening…
        └── lib/              # client API, filtres, types
```

## Données (seed)

Deux niveaux de contenu :

1. **70 timbres édités** (numéros 1 à 70), avec fiche historique rédigée, tirage et cote indicative ;
2. un **catalogue étendu d'environ 1 000 timbres** (numéros 71 et suivants), produit automatiquement depuis Wikimedia Commons par le pipeline [`catalog/`](catalog/README.md) et chargé depuis `server/prisma/data/catalog.json`. Ces timbres ont une **fiche courte** (date, série, sujet, valeur faciale, référence catalogue, thèmes) et une **cote estimée d'après l'âge** (affichée « Cote ~ » sur la carte, « Cote estimée » dans la fiche) : ce n'est pas une cote de catalogue. Ils sont rangés dans un album par pays et alimentent les boosters régionaux (Europe, Afrique, Asie, Amériques, Océanie).
3. en option, la **collecte massive** (objectif ~100 000 timbres, 186 pays) : `npm run catalog:mass` lance une collecte reprenable de ~2 jours sur Wikimedia Commons, puis `npm --prefix server run db:seed` importe ce qui est prêt (albums « pays · période », rareté relative). Détails dans [`catalog/README.md`](catalog/README.md#collecte-massive-objectif-100-000-timbres). L'API pagine tout (`/api/stamps?q=&country=&region=&rarity=&album=&owned=&page=&limit=`, `/api/stamps/facets`) pour rester rapide à cette échelle.
4. en option, l'**enrichissement Colnect** (tirage, impression, références Michel/Yvert/SG) avec une clé CAPI dans `catalog/.env` : `npm run catalog:colnect`, puis `npm --prefix server run db:seed`. Détails dans [`catalog/README.md`](catalog/README.md#enrichissement-colnect-clé-capi).

Les 70 timbres édités sont répartis dans 6 albums :

| Album | Timbres | Exemples |
| --- | --- | --- |
| Classiques français | 20 | Cérès 1849 (20 c noir, 1 F vermillon), Semeuse, Pasteur, Pont du Gard, Marianne de Cocteau |
| Colonies | 15 | Réunion 1852, Aigle impérial 1859, Nouvelle-Calédonie 1860, « Noël 1941 France Libre » |
| Monaco | 10 | Charles III 1885, mariage Rainier III–Grace Kelly 1956, Jules Verne 1955 |
| Europe | 8 | Penny Black, Colombe de Bâle, Sachsen-Dreier, Tre Skilling Banco jaune |
| Amériques | 7 | Olho-de-boi, Franklin 1847, Hawaï « Missionaries », 1 c magenta, Inverted Jenny |
| Thèmes (Arts, Sports, Nature) | 10 | JO d'Athènes 1896, Goya 1930, Braque/Matisse/Cézanne 1961, Singe chinois 1980 |

Chaque timbre a : pays, année, dessinateur, procédé d'impression, tirage, cote en euros, valeur faciale, thèmes, `history` (obligatoire, vérifiée par un test : 80 à 200 mots), `source` et `funFact`.

> ⚠️ Les cotes et tirages sont des **ordres de grandeur plausibles** inspirés des catalogues (Yvert & Tellier, Stanley Gibbons, Scott, Michel…), pas des valeurs de référence. Les fiches historiques résument des faits établis ; faites-les relire par un philatéliste avant une mise en production.

### Visuels

- **Vraies images** : la plupart des timbres utilisent une numérisation issue de **Wikimedia Commons**, stockée dans `server/public/stamps/` et servie par `GET /api/images/:fichier`. L'auteur, la licence et le lien vers la page source de chaque image sont dans `server/prisma/data/images.json` et s'affichent dans la fiche du timbre (onglet « Fiche technique »). Quand la numérisation exacte n'existe pas, on utilise un timbre de la même série (même dessin, autre valeur faciale).
- **Repli SVG** : un timbre sans image Commons garde une vignette dentelée générée par le serveur (`GET /api/art/:slug.svg`).
- **Compléter les images** : `scripts/image-choices.json` liste le fichier Commons retenu pour chaque timbre. `cd server && npm run images:fetch` télécharge les images manquantes et met à jour `images.json` ; relancez ensuite le seed. Wikimedia limite fortement le débit (HTTP 429) : le script espace ses requêtes et peut être relancé autant de fois que nécessaire.
- Aucune image libre n'a été trouvée pour les timbres encore protégés (Monaco après 1939, tableaux de 1961, Japon 1948, Chine 1980…), qui gardent leur vignette SVG.

### Interface « jeu de cartes »

Chaque timbre est une carte à collectionner (`client/src/components/TradingCard.tsx`) :
- cadre aux couleurs de la rareté ;
- statistiques cote / tirage / année ;
- numéro de collection `№ 001/070` ;
- effet holographique sur les cartes Épiques et Légendaires.

Les boosters s'ouvrent en retournant les cartes une par une. La collection affiche aussi les cartes manquantes, en silhouette.

### Rareté calculée

`server/src/lib/rarity.ts` :

```
score = log10(cote €)
      + 1    si tirage < 10 000   (+0,5 si < 100 000)
      + 0,25 si émis avant 1870
COMMON < 1 ≤ UNCOMMON < 2 ≤ RARE < 3 ≤ EPIC < 4 ≤ LEGENDARY
```

Répartition obtenue : 30 Communs, 15 Peu communs, 7 Rares, 8 Épiques, 10 Légendaires.

## Règles du jeu

- **Inscription** : 500 pièces + 3 boosters gratuits.
- **Boosters** (5 cartes, 150 à 250 pièces) : France Classiques, Outre-mer & Monaco, Monde, Pionniers (avant 1860), Thématique Arts, Thématique Nature & Fleurs. Chaque carte tire une rareté avec les probabilités **60 / 25 / 10 / 4 / 1 %**, puis un timbre de cette rareté dans le pool du booster. Si le pool ne contient aucun timbre de cette rareté, on prend la rareté disponible la plus proche. Les doublons sont marqués.
- **Collection** : grille filtrable (pays, thème, rareté, album, recherche), affichage optionnel des manquants, modal avec onglets *Histoire* (texte, encadré « Le saviez-vous ? », source) et *Fiche technique*.
- **Albums** : progression par album ; un album complet rapporte 900 à 1 500 pièces.
- **Bourse** (achat / vente contre des pièces) :
  - Le prix de marché d'un timbre dépend de sa rareté (base 40 / 90 / 200 / 450 / 1 100 pièces), modulé par sa cote réelle (+12 % par facteur 10). Voir `server/src/lib/pricing.ts`.
  - Des bots publient en permanence une dizaine d'annonces, entre −5 % et +25 % du prix de marché, en ciblant en priorité votre liste de souhaits et vos timbres manquants.
  - Vous mettez vos doublons en vente au prix de votre choix :
    - jusqu'à −10 % du prix de marché, un bot achète immédiatement ;
    - entre −10 % et +30 %, les acheteurs finissent par passer ;
    - au-delà de +30 %, personne n'achète.
  - Le comptoir rachète tout de suite un doublon à 40 % du prix de marché.
  - Un autre joueur peut aussi acheter vos annonces.
- **Échanges** (troc carte contre carte) : vous proposez un doublon contre un timbre manquant. Un bot accepte si l'échange est équitable : rareté au plus égale, cote ≤ 1,5× + 5 €. Sinon l'offre reste visible pour les autres joueurs.
- **Collection** :
  - Filtres Toutes / Possédées / Manquantes / Doublons / Souhaitées.
  - Valeur de la collection : cote cumulée et valeur à la Bourse.
  - Liste de souhaits, depuis la fiche d'une carte manquante.
  - Seuls les doublons se vendent ou s'échangent : l'exemplaire original reste toujours dans le classeur.
- **Journal** : chaque achat, vente, rachat au comptoir ou échange est historisé (onglet Journal de la Bourse).
- **Marché** : on propose un **doublon** contre un timbre manquant. Un bot accepte tout de suite si l'échange est équitable (rareté demandée ≤ rareté offerte et cote demandée ≤ 1,5 × cote offerte + 5 €). Sinon l'offre reste visible pour les autres joueurs. Des bots publient aussi des offres en continu (marché simulé).

## API (préfixe `/api`)

| Méthode | Route | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/register`, `/auth/login` | | Renvoie `{ token, user }` |
| GET | `/auth/me` | ✔ | Joueur courant |
| GET | `/stamps`, `/stamps/:id` | | Catalogue (filtres `country`, `rarity`, `album`, `theme`) |
| GET | `/art/:slug.svg` | | Vignette générée (repli) |
| GET | `/images/:fichier` | | Numérisation Wikimedia Commons |
| GET | `/boosters` | | Boutique |
| POST | `/boosters/:id/open` | ✔ | `{ useFree?: boolean }` → 5 cartes |
| GET | `/collection` | ✔ | Timbres possédés, exemplaires, doublons |
| GET | `/albums` · POST `/albums/:id/claim` | ✔ | Progression et récompense |
| GET | `/bourse` | ✔ | Annonces, mes annonces, doublons vendables (prix de marché et prix du comptoir) |
| POST | `/bourse/listings` | ✔ | `{ userStampId, price }` : mise en vente d'un doublon |
| POST | `/bourse/listings/:id/buy` · DELETE `/bourse/listings/:id` | ✔ | Acheter / retirer une annonce |
| POST | `/bourse/comptoir` | ✔ | `{ userStampId }` : rachat immédiat d'un doublon |
| GET | `/activity` | ✔ | Journal des transactions |
| GET · PUT · DELETE | `/wishlist[/:stampId]` | ✔ | Liste de souhaits |
| GET | `/market` | ✔ | Offres ouvertes (+ génération des offres de bots) |
| POST | `/market/offers` | ✔ | `{ userStampId, wantedStampId }` |
| POST | `/market/offers/:id/accept` · DELETE `/market/offers/:id` | ✔ | Accepter / annuler |

## Passer à PostgreSQL

Dans `server/prisma/schema.prisma`, remplacez `provider = "sqlite"` par `"postgresql"` et mettez une URL Postgres dans `DATABASE_URL`, puis lancez `npx prisma db push && npx prisma db seed`. Les champs `themes` et `pool` sont stockés en JSON sérialisé et fonctionnent tels quels sur les deux bases. Sur Postgres, on peut les passer en `String[]` / `Json`.

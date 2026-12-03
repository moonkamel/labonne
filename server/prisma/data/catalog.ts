/**
 * Catalogue étendu (≈ 1 000 timbres) produit par le pipeline `catalog/` à partir
 * de Wikimedia Commons. Fiches courtes, cote estimée, image hébergée par Commons.
 * Le fichier catalog.json est facultatif : sans lui, seuls les 70 timbres édités sont semés.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface CatalogStamp {
  slug: string;
  commons_title: string;
  country_key: string;
  country: string;
  year: number;
  name: string;
  face_value: string;
  issued_on: string | null;
  series: string | null;
  catalog_ref: string | null;
  themes: string[];
  cote_eur: number;
  cote_estimated: boolean;
  image_url: string;
  image_author: string;
  image_license: string;
  source_url: string;
  history: string;
  source: string;
  album: string;
}

export interface CatalogAlbum { slug: string; name: string; country: string; count: number }

const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, 'catalog.json');

export const catalog: { albums: CatalogAlbum[]; stamps: CatalogStamp[] } = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8'))
  : { albums: [], stamps: [] };

/** Couleur de cadre par pays (utilisée par la vignette SVG de secours). */
export const COUNTRY_COLORS: Record<string, string> = {
  'cat-urss': '#b3261e', 'cat-inde': '#e07b00', 'cat-hongrie': '#2e7d32', 'cat-bresil': '#1b8a3a',
  'cat-indonesie': '#c62828', 'cat-rda': '#37474f', 'cat-algerie': '#00695c', 'cat-bielorussie': '#ad1457',
  'cat-israel': '#1565c0', 'cat-moldavie': '#283593', 'cat-perou': '#8e2424', 'cat-france': '#1a237e',
};

/** Boosters régionaux puisant dans le catalogue étendu. */
export const catalogBoosters = [
  { slug: 'catalogue-est', name: 'Booster Europe de l’Est', description: 'URSS, RDA, Hongrie, Biélorussie, Moldavie.', priceCoins: 120, pool: { albums: ['cat-urss', 'cat-rda', 'cat-hongrie', 'cat-bielorussie', 'cat-moldavie'] } },
  { slug: 'catalogue-asie', name: 'Booster Asie & Proche-Orient', description: 'Inde, Indonésie, Israël.', priceCoins: 120, pool: { albums: ['cat-inde', 'cat-indonesie', 'cat-israel'] } },
  { slug: 'catalogue-sud', name: 'Booster Amérique du Sud & Maghreb', description: 'Brésil, Pérou, Algérie.', priceCoins: 120, pool: { albums: ['cat-bresil', 'cat-perou', 'cat-algerie'] } },
];

/**
 * Catalogue étendu (≈ 1 000 timbres) produit par le pipeline `catalog/` à partir
 * de Wikimedia Commons. Fiches courtes, cote estimée, image hébergée par Commons.
 * Le fichier catalog.json est facultatif : sans lui, seuls les 70 timbres édités sont semés.
 */
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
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
  region?: string;
  // Complétés par l'overlay Colnect (facultatif)
  designer?: string | null;
  printing?: string | null;
  tirage?: number | null;
}

/** Fiche Colnect réduite (`python -m timbres_catalog colnect` → overlay.json). */
export interface ColnectOverlay {
  tirage?: number;
  printing?: string;
  designer?: string;
  printer?: string;
  catalog_codes?: string;
  issued_on?: string;
  series?: string;
  face_value?: string;
  colors?: string;
  score?: number;
}

export interface CatalogAlbum { slug: string; name: string; country: string; region: string; count: number }

const here = dirname(fileURLToPath(import.meta.url));
const SMALL = join(here, 'catalog.json');
/** Export de la collecte massive (`python -m timbres_catalog mass`), non versionné. */
export const FULL_CATALOG = process.env.CATALOG_FULL ?? join(here, '..', '..', '..', 'catalog', 'data', 'mass', 'catalog-full.jsonl.gz');

export const REGIONS: Record<string, string> = {
  europe: 'Europe', afrique: 'Afrique', asie: 'Asie & Moyen-Orient', ameriques: 'Amériques', oceanie: 'Océanie', monde: 'Monde',
};

/** Région des pays des timbres édités et du petit catalogue (le catalogue massif fournit la sienne). */
const REGION_BY_COUNTRY: Record<string, string> = {
  France: 'europe', Monaco: 'europe', 'Grande-Bretagne': 'europe', Suisse: 'europe', 'Allemagne (Bavière)': 'europe',
  'Allemagne (Saxe)': 'europe', Belgique: 'europe', Espagne: 'europe', Suède: 'europe', Grèce: 'europe', Italie: 'europe',
  URSS: 'europe', RDA: 'europe', Hongrie: 'europe', Biélorussie: 'europe', Moldavie: 'europe',
  Réunion: 'afrique', Tunisie: 'afrique', 'Côte française des Somalis': 'afrique', Sénégal: 'afrique', Madagascar: 'afrique', Algérie: 'afrique',
  Indochine: 'asie', Japon: 'asie', Chine: 'asie', Inde: 'asie', Indonésie: 'asie', Israël: 'asie',
  'Saint-Pierre-et-Miquelon': 'ameriques', Brésil: 'ameriques', 'États-Unis': 'ameriques', Canada: 'ameriques', Chili: 'ameriques',
  'Guyane britannique': 'ameriques', Pérou: 'ameriques',
  'Nouvelle-Calédonie': 'oceanie', "Établissements français de l'Océanie": 'oceanie', Australie: 'oceanie', "Royaume d'Hawaï": 'oceanie',
  'Colonies françaises': 'monde',
};
export const regionOf = (country: string): string => REGION_BY_COUNTRY[country] ?? 'monde';

/** Enrichissement Colnect, non versionné : tirage, impression, références Michel/Yvert/SG… */
export const COLNECT_OVERLAY = process.env.CATALOG_COLNECT ?? join(here, '..', '..', '..', 'catalog', 'data', 'colnect', 'overlay.json');
const COLNECT_ID = /\bColnect (\d+)\b/;

export function colnectIdOf(s: Pick<CatalogStamp, 'catalog_ref' | 'commons_title'>): string | null {
  return (s.catalog_ref ?? '').match(COLNECT_ID)?.[1] ?? s.commons_title.match(COLNECT_ID)?.[1] ?? null;
}

/** Applique une fiche Colnect : n'écrase jamais une donnée Commons renseignée, sauf la valeur faciale absente. */
export function applyColnect(s: CatalogStamp, o: ColnectOverlay | undefined): CatalogStamp {
  if (!o) return s;
  const id = colnectIdOf(s);
  const ref = [o.catalog_codes, id && `Colnect ${id}`].filter(Boolean).join(' · ');
  return {
    ...s,
    tirage: s.tirage ?? o.tirage ?? null,
    printing: s.printing ?? ([o.printing, o.printer && `imprimeur : ${o.printer}`].filter(Boolean).join(' · ') || null),
    designer: s.designer ?? o.designer ?? null,
    catalog_ref: ref || s.catalog_ref,
    issued_on: s.issued_on ?? o.issued_on ?? null,
    series: s.series ?? o.series ?? null,
    face_value: !s.face_value || s.face_value === 'non indiquée' ? (o.face_value ?? s.face_value) : s.face_value,
    source: s.source.includes('Colnect') ? s.source : `${s.source}, d'après Colnect`,
  };
}

function withColnect(stamps: CatalogStamp[]): CatalogStamp[] {
  if (!existsSync(COLNECT_OVERLAY)) return stamps;
  const overlay: Record<string, ColnectOverlay> = JSON.parse(readFileSync(COLNECT_OVERLAY, 'utf8'));
  return stamps.map((s) => {
    const id = colnectIdOf(s);
    return id ? applyColnect(s, overlay[id]) : s;
  });
}

const PERIODS: [number, number, string][] = [
  [1840, 1899, '1840–1899'], [1900, 1939, '1900–1939'], [1940, 1969, '1940–1969'], [1970, 1999, '1970–1999'], [2000, 2100, 'depuis 2000'],
];
function period(year: number): [string, string] {
  const p = PERIODS.find(([lo, hi]) => year >= lo && year <= hi) ?? PERIODS[PERIODS.length - 1];
  return [String(p[0]), p[2]];
}

function readFull(file: string): CatalogStamp[] {
  const text = gunzipSync(readFileSync(file)).toString('utf8');
  const out: CatalogStamp[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      /* ligne tronquée : ignorée */
    }
  }
  return out;
}

/**
 * Catalogue étendu. Si l'export de la collecte massive est présent, il est utilisé
 * (complété par les timbres du petit catalogue qu'il ne contient pas), rangé en albums
 * « pays · période ». Sinon : le petit catalogue versionné (≈ 1 000 timbres, un album par pays).
 */
export function loadCatalog(): { albums: CatalogAlbum[]; stamps: CatalogStamp[]; massive: boolean } {
  const small: { albums: Omit<CatalogAlbum, 'region'>[]; stamps: CatalogStamp[] } = existsSync(SMALL)
    ? JSON.parse(readFileSync(SMALL, 'utf8'))
    : { albums: [], stamps: [] };
  if (!existsSync(FULL_CATALOG)) {
    const stamps = withColnect(small.stamps).map((s) => ({ ...s, region: s.region ?? regionOf(s.country) }));
    return { albums: small.albums.map((a) => ({ ...a, region: regionOf(a.country) })), stamps, massive: false };
  }
  const full = readFull(FULL_CATALOG);
  const titles = new Set(full.map((s) => s.commons_title));
  const slugs = new Set(full.map((s) => s.slug));
  const stamps = withColnect([...full, ...small.stamps.filter((s) => !titles.has(s.commons_title) && !slugs.has(s.slug))]).map((s) => {
    const [p] = period(s.year);
    return { ...s, region: s.region ?? regionOf(s.country), album: `m-${s.country_key}-${p}` };
  });
  stamps.sort((a, b) => a.country.localeCompare(b.country, 'fr') || a.year - b.year || a.slug.localeCompare(b.slug));
  const albums = new Map<string, CatalogAlbum>();
  for (const s of stamps) {
    const a = albums.get(s.album);
    if (a) a.count++;
    else albums.set(s.album, { slug: s.album, name: `${s.country} · ${period(s.year)[1]}`, country: s.country, region: s.region!, count: 1 });
  }
  return { albums: [...albums.values()], stamps, massive: true };
}

/**
 * Rareté du catalogue : sa cote n'est qu'un ordre de grandeur (âge), on classe donc les
 * timbres entre eux. Les 0,5 % les mieux cotés sont légendaires, puis 2 % épiques,
 * 8 % rares, 25 % peu communs.
 */
export function relativeRarities(cotes: number[]): string[] {
  const order = cotes.map((c, i) => [c, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const out = new Array<string>(cotes.length);
  const n = cotes.length;
  const cuts: [number, string][] = [[0.005, 'LEGENDARY'], [0.025, 'EPIC'], [0.105, 'RARE'], [0.355, 'UNCOMMON'], [1.01, 'COMMON']];
  order.forEach(([, i], rank) => {
    out[i] = cuts.find(([f]) => rank < Math.floor(f * n) || f > 1)![1];
  });
  return out;
}

/** Couleur de cadre par région (vignette SVG de secours). */
export const REGION_COLORS: Record<string, string> = {
  europe: '#1a237e', afrique: '#00695c', asie: '#c62828', ameriques: '#1b8a3a', oceanie: '#0277bd', monde: '#5d4037',
};

/** Boosters régionaux : ils puisent dans tout le catalogue (timbres édités compris). */
export const catalogBoosters = [
  { slug: 'region-europe', name: 'Booster Europe', description: 'De la Suède au Portugal, de l’URSS à l’Irlande.', priceCoins: 120, pool: { regions: ['europe'] } },
  { slug: 'region-afrique', name: 'Booster Afrique', description: 'Du Maroc à l’Afrique du Sud, colonies et indépendances.', priceCoins: 120, pool: { regions: ['afrique'] } },
  { slug: 'region-asie', name: 'Booster Asie & Moyen-Orient', description: 'Japon, Chine, Inde, Iran, Israël…', priceCoins: 120, pool: { regions: ['asie'] } },
  { slug: 'region-ameriques', name: 'Booster Amériques', description: 'Du Canada à la Terre de Feu, Caraïbes comprises.', priceCoins: 120, pool: { regions: ['ameriques'] } },
  { slug: 'region-oceanie', name: 'Booster Océanie', description: 'Australie, Nouvelle-Zélande et îles du Pacifique.', priceCoins: 120, pool: { regions: ['oceanie'] } },
];

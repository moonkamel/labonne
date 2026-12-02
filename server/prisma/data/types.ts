export type AlbumSlug =
  | 'classiques-francais'
  | 'colonies'
  | 'monaco'
  | 'europe'
  | 'ameriques'
  | 'themes';

export interface StampSeed {
  slug: string;
  name: string;
  country: string;
  year: number;
  designer?: string;
  printing?: string;
  /** Nombre d'exemplaires imprimés (estimation plausible). */
  tirage?: number;
  /** Cote indicative en euros (oblitéré sauf mention contraire). */
  coteEur: number;
  /** Valeur faciale affichée sur la vignette générée. */
  faceValue: string;
  /** Couleur dominante du timbre (hex), utilisée pour la vignette. */
  color: string;
  history: string;
  source: string;
  funFact?: string;
  themes: string[];
  album: AlbumSlug;
}

import { franceStamps } from './france';
import { coloniesStamps } from './colonies';
import { monacoStamps } from './monaco';
import { internationalStamps } from './international';
import { themeStamps } from './themes';
import type { AlbumSlug, StampSeed } from './types';

export * from './types';

export const allStamps: StampSeed[] = [
  ...franceStamps,
  ...coloniesStamps,
  ...monacoStamps,
  ...internationalStamps,
  ...themeStamps,
];

export const albums: { slug: AlbumSlug; name: string; description: string; rewardCoins: number }[] = [
  { slug: 'classiques-francais', name: 'Classiques français', description: 'De la Cérès de 1849 à la Marianne de Cocteau : un siècle de timbres français.', rewardCoins: 1500 },
  { slug: 'colonies', name: 'Colonies', description: "Émissions générales et timbres des territoires de l'ancien empire colonial.", rewardCoins: 1200 },
  { slug: 'monaco', name: 'Monaco', description: 'La Principauté, de Charles III à la princesse Grace.', rewardCoins: 900 },
  { slug: 'europe', name: 'Europe', description: 'Les pionniers européens : Penny Black, Colombe de Bâle, Tre Skilling…', rewardCoins: 1000 },
  { slug: 'ameriques', name: 'Amériques', description: 'Du « Bull’s eye » brésilien au 1 cent magenta et à l’Inverted Jenny.', rewardCoins: 1000 },
  { slug: 'themes', name: 'Thèmes (Arts, Sports, Nature)', description: 'Jeux olympiques, chefs-d’œuvre de la peinture et faune du monde.', rewardCoins: 900 },
];

export const boosters = [
  { slug: 'france-classiques', name: 'Booster France Classiques', description: 'Timbres de France métropolitaine, de 1849 à 1961.', priceCoins: 150, pool: { countries: ['France'] } },
  { slug: 'outre-mer', name: 'Booster Outre-mer & Monaco', description: 'Colonies françaises et Principauté de Monaco.', priceCoins: 150, pool: { albums: ['colonies', 'monaco'] } },
  { slug: 'monde', name: 'Booster Monde', description: 'Tous les timbres du catalogue, toutes origines confondues.', priceCoins: 200, pool: {} },
  { slug: 'pionniers', name: 'Booster Pionniers (avant 1860)', description: 'Les tout premiers timbres de l’histoire postale.', priceCoins: 250, pool: { yearMax: 1859 } },
  { slug: 'thematique-arts', name: 'Booster Thématique Arts', description: 'Peinture, allégories et chefs-d’œuvre gravés.', priceCoins: 180, pool: { themes: ['Art', 'Peinture', 'Allégories'] } },
  { slug: 'thematique-nature', name: 'Booster Thématique Nature & Fleurs', description: 'Faune, flore et océans.', priceCoins: 180, pool: { themes: ['Nature', 'Faune', 'Fleurs', 'Marine'] } },
] as const;

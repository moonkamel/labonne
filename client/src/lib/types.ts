export type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export interface Stamp {
  id: string;
  slug: string;
  number: number;
  name: string;
  country: string;
  year: number;
  designer: string | null;
  printing: string | null;
  tirage: number | null;
  coteEur: number;
  /** Cote estimée d'après l'âge (catalogue Commons), pas une cote de catalogue. */
  coteEstimated?: boolean;
  catalogRef?: string | null;
  rarity: Rarity;
  imageUrl: string;
  faceValue: string;
  color: string;
  imageAuthor?: string | null;
  imageLicense?: string | null;
  imageSource?: string | null;
  history: string;
  source: string;
  funFact: string | null;
  themes: string[];
  album?: { slug: string; name: string };
}

export interface User {
  id: string;
  email: string;
  username: string;
  coins: number;
  freeBoosters: number;
}

export interface CollectionItem {
  stamp: Stamp & { album: { slug: string; name: string } };
  copies: { id: string; isDuplicate: boolean; obtainedAt: string }[];
  count: number;
  duplicates: number;
}

export interface Booster {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceCoins: number;
  cardsPerBooster: number;
  poolSize: number;
}

export interface Album {
  id: string;
  slug: string;
  name: string;
  description: string;
  rewardCoins: number;
  stampIds: string[];
  total: number;
  owned: number;
  complete: boolean;
  claimed: boolean;
}

export interface Offer {
  id: string;
  status: string;
  owner?: { username: string; isBot: boolean };
  offeredStamp: Stamp;
  wantedStamp: Stamp;
  canAccept?: boolean;
  wouldBeNew?: boolean;
  wished?: boolean;
}

export interface CollectionResponse {
  items: (CollectionItem & { marketPrice: number })[];
  totalCopies: number;
  distinct: number;
  duplicates: number;
  coteTotal: number;
  coinValue: number;
  wishlist: string[];
}

export interface Listing {
  id: string;
  price: number;
  marketPrice: number;
  createdAt: string;
  seller?: { username: string; isBot: boolean };
  stamp: Stamp;
  owned?: boolean;
  wished?: boolean;
}

export interface Sellable {
  userStampId: string;
  stamp: Stamp;
  marketPrice: number;
  counterPrice: number;
}

export interface BourseResponse {
  listings: Listing[];
  myListings: Listing[];
  sellable: Sellable[];
}

export interface ActivityItem {
  id: string;
  kind: 'BUY' | 'SELL' | 'COUNTER' | 'TRADE';
  coins: number;
  counterparty: string | null;
  createdAt: string;
  stamp: Stamp | null;
  otherStamp: Stamp | null;
}

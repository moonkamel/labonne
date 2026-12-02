import { RARITY_META } from '../lib/rarity';
import type { Rarity } from '../lib/types';

export function RarityBadge({ rarity, className = '' }: { rarity: Rarity; className?: string }) {
  const meta = RARITY_META[rarity];
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.className} ${className}`}>
      {meta.label}
    </span>
  );
}

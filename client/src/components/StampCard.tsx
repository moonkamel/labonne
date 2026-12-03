import { motion } from 'framer-motion';
import type { Stamp } from '../lib/types';
import { RarityBadge } from './RarityBadge';
import { formatEur } from '../lib/rarity';

interface Props {
  stamp: Stamp;
  count?: number;
  locked?: boolean;
  badge?: string;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md';
}

/** Carte à collectionner : vignette dentelée + nom, rareté, cote. */
export function StampCard({ stamp, count, locked, badge, selected, onClick, size = 'md' }: Props) {
  return (
    <motion.button
      type="button"
      layout
      whileHover={{ y: -3, rotate: -0.6 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      aria-label={stamp.name}
      className={`relative flex w-full flex-col overflow-hidden rounded-xl bg-white/80 text-left transition glow-${stamp.rarity} ${
        selected ? 'ring-4 ring-stamp-red' : ''
      } ${locked ? 'opacity-45 grayscale' : ''}`}
    >
      <div className="relative flex items-center justify-center p-2" style={{ background: `${stamp.color}14` }}>
        <img src={stamp.imageUrl} alt="" loading="lazy" className={`${size === 'sm' ? 'h-24' : 'h-32 sm:h-36'} w-full object-contain drop-shadow`} />
        {stamp.rarity === 'LEGENDARY' && !locked && <div className="shine pointer-events-none absolute inset-0" />}
        {count && count > 1 ? (
          <span className="absolute right-1.5 top-1.5 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-bold text-paper">×{count}</span>
        ) : null}
        {badge ? (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-stamp-red px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{badge}</span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2">
        <p className="line-clamp-2 font-serif text-[13px] leading-tight">{locked ? '???' : stamp.name}</p>
        <div className="mt-auto flex items-center justify-between gap-1">
          <RarityBadge rarity={stamp.rarity} />
          {!locked && <span className="text-[11px] font-semibold text-sepia">{formatEur(stamp.coteEur)}</span>}
        </div>
      </div>
    </motion.button>
  );
}

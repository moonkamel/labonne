import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion';
import type { PointerEvent } from 'react';
import type { Stamp } from '../lib/types';
import { RARITY_META, formatEur, formatInt } from '../lib/rarity';
import { stampImgFallback } from '../lib/images';

/** Numéro de collection sur 4 chiffres (70 timbres édités + catalogue étendu). */
export const cardNumber = (n: number) => String(n).padStart(4, '0');

interface Props {
  stamp: Stamp;
  count?: number;
  locked?: boolean;
  badge?: { label: string; tone: 'new' | 'dup' };
  selected?: boolean;
  onClick?: () => void;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Met en avant une statistique (ex. la cote). */
  highlight?: 'cote' | 'tirage' | 'year';
  tilt?: boolean;
}

const SPARKLES: [number, number, number][] = [[8, 12, 0], [82, 8, 0.7], [90, 46, 1.4], [6, 60, 1.9], [48, 4, 1.1], [70, 88, 0.4], [20, 90, 1.6]];

const WIDTH = { xs: 'w-[118px]', sm: 'w-[150px]', md: 'w-full', lg: 'w-[280px] sm:w-[300px]' };

function compactInt(n: number | null): string {
  if (n == null) return '?';
  if (n >= 1e9) return `${(n / 1e9).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Md`;
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)} k`;
  return formatInt(n);
}

function compactEur(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M€`;
  if (n >= 1e4) return `${Math.round(n / 1e3)} k€`;
  return formatEur(n);
}

/**
 * Carte à collectionner : cadre aux couleurs de la rareté, fenêtre d'illustration,
 * statistiques (cote, tirage, année), numéro de collection et effet holographique
 * qui suit le pointeur pour les cartes Épiques et Légendaires.
 */
export function TradingCard({ stamp, count, locked, badge, selected, onClick, size = 'md', highlight, tilt = true }: Props) {
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [9, -9]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], [-11, 11]), { stiffness: 200, damping: 18 });
  const gx = useTransform(mx, [0, 1], [0, 100]);
  const gy = useTransform(my, [0, 1], [0, 100]);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,.45), transparent 45%)`;
  const holoPos = useMotionTemplate`${gx}% ${gy}%`;

  const rank = RARITY_META[stamp.rarity].rank;
  const holo = !locked && rank >= 3;
  const small = size === 'xs' || size === 'sm';

  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!tilt || e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  }
  function leave() {
    mx.set(0.5);
    my.set(0.5);
  }

  return (
    <motion.button
      type="button"
      aria-label={locked ? `Carte n° ${stamp.number} manquante` : stamp.name}
      onClick={onClick}
      onPointerMove={move}
      onPointerLeave={leave}
      whileTap={{ scale: 0.97 }}
      style={{ rotateX: tilt ? rx : 0, rotateY: tilt ? ry : 0, transformPerspective: 900 }}
      className={`tcard tcard-${stamp.rarity} ${WIDTH[size]} ${selected ? 'tcard-selected' : ''} ${locked ? 'tcard-locked' : ''} relative block shrink-0 text-left`}
    >
      <div className="tcard-inner flex aspect-[5/7] flex-col">
        {/* En-tête : nom + rareté */}
        <div className="tcard-head flex items-start justify-between gap-1">
          <p className={`font-serif font-bold leading-tight ${small ? 'line-clamp-2 text-[10px]' : 'line-clamp-2 text-[13px] sm:text-sm'}`}>
            {locked ? '? ? ?' : stamp.name}
          </p>
          <span className={`tcard-gem ${small ? 'h-3 w-3' : 'h-4 w-4'}`} title={RARITY_META[stamp.rarity].label} />
        </div>

        {/* Illustration */}
        <div className="tcard-art relative mx-1.5 flex flex-1 items-center justify-center overflow-hidden">
          {!locked ? (
            <img src={stamp.imageUrl} onError={stampImgFallback(stamp.slug)} alt="" loading="lazy" draggable={false} className="relative z-[1] max-h-[88%] max-w-[86%] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,.45)]" />
          ) : (
            <span className="font-serif text-3xl text-white/25">#{cardNumber(stamp.number)}</span>
          )}
          {count && count > 1 ? <span className="tcard-count">×{count}</span> : null}
          {badge ? <span className={`tcard-badge ${badge.tone === 'new' ? 'bg-[#e0453a]' : 'bg-[#2b2f3a]'}`}>{badge.label}</span> : null}
        </div>

        {/* Ligne de type */}
        <div className={`tcard-type flex items-center justify-between ${small ? 'text-[8px]' : 'text-[10px]'}`}>
          <span className="truncate">{locked ? '—' : `${stamp.country} · ${stamp.year}`}</span>
          <span className="shrink-0 font-bold uppercase tracking-wider">{RARITY_META[stamp.rarity].label}</span>
        </div>

        {/* Statistiques */}
        <div className={`grid grid-cols-3 gap-1 px-1.5 ${small ? 'pb-1' : 'pb-1.5'}`}>
          {([
            ['cote', stamp.coteEstimated ? 'Cote ~' : 'Cote', locked ? '?' : compactEur(stamp.coteEur)],
            ['tirage', 'Tirage', locked ? '?' : compactInt(stamp.tirage)],
            ['year', 'Année', locked ? '?' : String(stamp.year)],
          ] as const).map(([key, label, value]) => (
            <div key={key} className={`tcard-stat ${highlight === key ? 'tcard-stat-hl' : ''}`}>
              <span className={small ? 'text-[7px]' : 'text-[8px]'}>{label}</span>
              <b className={small ? 'text-[9px]' : 'text-[11px] sm:text-xs'}>{value}</b>
            </div>
          ))}
        </div>

        {/* Pied : numéro de collection */}
        <div className={`tcard-foot flex justify-between gap-1 whitespace-nowrap ${small ? 'text-[7px]' : 'text-[9px]'}`}>
          <span>№ {cardNumber(stamp.number)}</span>
          <span className="truncate">{locked ? '' : stamp.faceValue}</span>
        </div>
      </div>

      {holo && <motion.div className="tcard-holo" style={{ backgroundPosition: holoPos }} />}
      {!locked && stamp.rarity === 'LEGENDARY' && (
        <div className="tcard-sparkles" aria-hidden>
          {SPARKLES.map(([l, t, d], i) => (
            <b key={i} style={{ left: `${l}%`, top: `${t}%`, animationDelay: `${d}s` }} />
          ))}
        </div>
      )}
      {tilt && <motion.div className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: glare, mixBlendMode: 'overlay' }} />}
    </motion.button>
  );
}

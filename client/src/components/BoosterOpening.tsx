import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import type { Stamp } from '../lib/types';
import { RarityBadge } from './RarityBadge';
import { RARITY_META, formatEur } from '../lib/rarity';

export interface DrawnCard {
  userStampId: string;
  isNew: boolean;
  isDuplicate: boolean;
  stamp: Stamp;
}

interface Props {
  boosterName: string;
  cards: DrawnCard[] | null;
  onClose: () => void;
  onInspect: (s: Stamp) => void;
}

/** Animation d'ouverture : le booster tremble, se déchire, puis on retourne les cartes une à une. */
export function BoosterOpening({ boosterName, cards, onClose, onInspect }: Props) {
  const [torn, setTorn] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const allRevealed = cards ? revealed.size === cards.length : false;
  const best = cards ? Math.max(...cards.map((c) => RARITY_META[c.stamp.rarity].rank)) : 0;

  const reveal = (i: number) => setRevealed((r) => new Set(r).add(i));

  return (
    <motion.div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-ink/90 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="m-auto flex w-full flex-col items-center py-4">
      <AnimatePresence mode="wait">
        {!torn ? (
          <motion.button
            key="pack"
            aria-label="Ouvrir le booster"
            onClick={() => cards && setTorn(true)}
            className="relative flex h-80 w-56 flex-col items-center justify-center rounded-2xl border-4 border-legendary bg-gradient-to-br from-stamp-red to-[#5c1420] text-paper shadow-2xl"
            initial={{ scale: 0.6, rotate: -10 }}
            animate={{ scale: 1, rotate: [0, -2, 2, -2, 2, 0] }}
            transition={{ rotate: { repeat: Infinity, duration: 1.1, repeatDelay: 0.6 } }}
            exit={{ scale: 1.4, opacity: 0, rotate: 8, transition: { duration: 0.35 } }}
          >
            <div className="shine absolute inset-0 rounded-xl" />
            <span className="text-6xl">📮</span>
            <span className="mt-3 px-4 text-center font-serif text-lg font-bold">{boosterName}</span>
            <span className="mt-6 text-xs uppercase tracking-widest opacity-80">{cards ? 'Touchez pour ouvrir' : 'Préparation…'}</span>
          </motion.button>
        ) : (
          <motion.div key="cards" className="w-full max-w-3xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <p className="mb-4 text-center font-serif text-xl text-paper">{allRevealed ? (best >= 3 ? '✨ Tirage exceptionnel !' : 'Votre tirage') : 'Retournez vos cartes'}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {cards!.map((c, i) => (
                <motion.div
                  key={c.userStampId}
                  className="relative h-56 [perspective:900px]"
                  initial={{ y: -200, opacity: 0, rotate: (i - 2) * 8 }}
                  animate={{ y: 0, opacity: 1, rotate: 0 }}
                  transition={{ delay: i * 0.12, type: 'spring', damping: 14 }}
                >
                  <motion.div
                    className="relative h-full w-full cursor-pointer [transform-style:preserve-3d]"
                    animate={{ rotateY: revealed.has(i) ? 180 : 0 }}
                    transition={{ duration: 0.6 }}
                    onClick={() => (revealed.has(i) ? onInspect(c.stamp) : reveal(i))}
                  >
                    <div className="backface-hidden absolute inset-0 flex items-center justify-center rounded-xl border-4 border-paper/70 bg-[repeating-linear-gradient(45deg,#8a6a44_0_8px,#7a5c38_8px_16px)] text-4xl shadow-lg">
                      ✉️
                    </div>
                    <div className={`backface-hidden absolute inset-0 flex flex-col rounded-xl bg-paper p-2 [transform:rotateY(180deg)] glow-${c.stamp.rarity}`}>
                      {c.isNew && <span className="absolute left-1 top-1 z-10 rounded-full bg-stamp-red px-1.5 text-[10px] font-bold text-white">NOUVEAU</span>}
                      {c.isDuplicate && <span className="absolute left-1 top-1 z-10 rounded-full bg-ink px-1.5 text-[10px] font-bold text-paper">DOUBLON</span>}
                      {c.stamp.rarity === 'LEGENDARY' && <div className="shine pointer-events-none absolute inset-0 rounded-xl" />}
                      <img src={c.stamp.imageUrl} alt="" className="mx-auto h-28 w-full object-contain" />
                      <p className="mt-1 line-clamp-2 font-serif text-xs leading-tight">{c.stamp.name}</p>
                      <div className="mt-auto flex items-center justify-between">
                        <RarityBadge rarity={c.stamp.rarity} />
                        <span className="text-[10px] font-semibold text-sepia">{formatEur(c.stamp.coteEur)}</span>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              ))}
            </div>
            <div className="mt-6 flex justify-center gap-3">
              {!allRevealed ? (
                <button onClick={() => setRevealed(new Set(cards!.map((_, i) => i)))} className="rounded-full bg-paper px-5 py-2.5 font-bold text-ink">
                  Tout retourner
                </button>
              ) : (
                <button onClick={onClose} className="rounded-full bg-legendary px-6 py-2.5 font-bold text-ink">
                  Ranger dans ma collection
                </button>
              )}
            </div>
            {allRevealed && <p className="mt-3 text-center text-xs text-paper/70">Touchez une carte pour lire sa fiche historique.</p>}
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </motion.div>
  );
}

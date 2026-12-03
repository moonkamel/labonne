import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import type { Stamp } from '../lib/types';
import { RARITY_META } from '../lib/rarity';
import { TradingCard } from './TradingCard';
import { BoosterPack } from './BoosterPack';

export interface DrawnCard {
  userStampId: string;
  isNew: boolean;
  isDuplicate: boolean;
  stamp: Stamp;
}

interface Props {
  boosterName: string;
  boosterSlug: string;
  cards: DrawnCard[] | null;
  onClose: () => void;
  onInspect: (s: Stamp) => void;
}

/** Ouverture : le paquet tremble, se déchire, puis on retourne les cartes une à une. */
export function BoosterOpening({ boosterName, boosterSlug, cards, onClose, onInspect }: Props) {
  const [torn, setTorn] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const allRevealed = cards ? revealed.size === cards.length : false;
  const best = cards ? Math.max(...cards.map((c) => RARITY_META[c.stamp.rarity].rank)) : 0;
  const reveal = (i: number) => setRevealed((r) => new Set(r).add(i));

  return (
    <motion.div className="fixed inset-0 z-40 overflow-y-auto bg-[radial-gradient(circle_at_50%_40%,#2a3350,#07090d_70%)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="flex min-h-full flex-col items-center justify-center p-4 py-8">
        <AnimatePresence mode="wait">
          {!torn ? (
            <motion.button
              key="pack"
              aria-label="Ouvrir le booster"
              onClick={() => cards && setTorn(true)}
              initial={{ scale: 0.5, rotate: -12, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, rotate: [0, -2, 2, -2, 2, 0] }}
              transition={{ rotate: { repeat: Infinity, duration: 1.1, repeatDelay: 0.5 } }}
              exit={{ scale: 1.5, opacity: 0, rotate: 10, transition: { duration: 0.35 } }}
              className="flex flex-col items-center"
            >
              <BoosterPack name={boosterName} slug={boosterSlug} large />
              <span className="mt-6 text-xs font-bold uppercase tracking-[0.3em] text-gold">{cards ? 'Touchez pour ouvrir' : 'Préparation…'}</span>
            </motion.button>
          ) : (
            <motion.div key="cards" className="w-full max-w-5xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="mb-5 text-center font-serif text-2xl text-white">
                {allRevealed ? (best >= 3 ? '✨ Tirage exceptionnel !' : 'Votre tirage') : 'Retournez vos cartes'}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {cards!.map((c, i) => (
                  <motion.div
                    key={c.userStampId}
                    className="w-[44%] max-w-[190px] [perspective:1000px] sm:w-[18%]"
                    initial={{ y: -260, opacity: 0, rotate: (i - 2) * 10 }}
                    animate={{ y: 0, opacity: 1, rotate: 0 }}
                    transition={{ delay: i * 0.12, type: 'spring', damping: 14 }}
                  >
                    <motion.div
                      className="relative [transform-style:preserve-3d]"
                      animate={{ rotateY: revealed.has(i) ? 180 : 0 }}
                      transition={{ duration: 0.6 }}
                    >
                      <button aria-label={`Retourner la carte ${i + 1}`} onClick={() => reveal(i)} className="card-back backface-hidden block aspect-[5/7] w-full">
                        <div>
                          <span className="font-serif text-2xl font-bold text-gold">TM</span>
                        </div>
                      </button>
                      <div className="backface-hidden absolute inset-0 [transform:rotateY(180deg)]">
                        <TradingCard
                          stamp={c.stamp}
                          badge={c.isNew ? { label: 'Nouveau', tone: 'new' } : { label: 'Doublon', tone: 'dup' }}
                          onClick={() => onInspect(c.stamp)}
                        />
                      </div>
                    </motion.div>
                  </motion.div>
                ))}
              </div>
              <div className="mt-7 flex justify-center">
                {!allRevealed ? (
                  <button onClick={() => setRevealed(new Set(cards!.map((_, i) => i)))} className="btn-dark rounded-full px-6 py-2.5">
                    Tout retourner
                  </button>
                ) : (
                  <button onClick={onClose} className="btn-gold rounded-full px-7 py-3">
                    Ranger dans ma collection
                  </button>
                )}
              </div>
              {allRevealed && <p className="mt-3 text-center text-xs text-muted">Touchez une carte pour lire sa fiche historique.</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Rarity, Stamp } from '../lib/types';
import { RARITY_GLOW, RARITY_META } from '../lib/rarity';
import { setSoundOn, sfx, soundOn } from '../lib/sfx';
import { TradingCard } from './TradingCard';
import { BoosterPack, packColors } from './BoosterPack';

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

type Phase = 'sealed' | 'charging' | 'burst' | 'deck' | 'summary';

const rankOf = (r: Rarity) => RARITY_META[r].rank;
const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* non supporté */
  }
};

/**
 * Ouverture d'un booster en quatre temps :
 *  1. le paquet flotte — on le tire vers le haut (ou on le touche) pour l'ouvrir ;
 *  2. il se charge d'énergie, de la couleur de la meilleure carte, puis se déchire ;
 *  3. les cartes sortent en pile, de la moins rare à la plus rare : on retourne la carte
 *     du dessus, puis on la balaie sur le côté pour passer à la suivante ;
 *  4. récapitulatif du tirage.
 * Plus la carte est rare, plus l'effet est fort (étincelles, onde de choc, rayons, confettis).
 */
export function BoosterOpening({ boosterName, boosterSlug, cards, onClose, onInspect }: Props) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('sealed');
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [fx, setFx] = useState<{ key: number; rank: number } | null>(null);
  const [legendary, setLegendary] = useState(false);
  const [exitDir, setExitDir] = useState(1);
  const [sound, setSound] = useState(soundOn());
  const timers = useRef<number[]>([]);

  // Ordre de révélation : du plus commun au plus rare (le suspense monte).
  const order = useMemo(() => (cards ? [...cards].sort((a, b) => rankOf(a.stamp.rarity) - rankOf(b.stamp.rarity)) : []), [cards]);
  const best = order.length ? order[order.length - 1].stamp.rarity : 'COMMON';
  const bestRank = rankOf(best);
  const glow = RARITY_GLOW[best];
  const current = order[idx];
  const pack = packColors(boosterSlug);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, reduce ? Math.min(ms, 120) : ms));

  const opened = useRef(false);
  function open() {
    if (!cards || opened.current) return;
    opened.current = true;
    setPhase('charging');
    sfx.charge();
    vibrate(30);
    later(() => {
      setPhase('burst');
      sfx.tear();
      vibrate(bestRank >= 3 ? [60, 40, 120] : 60);
    }, 1100);
    later(() => setPhase('deck'), 1900);
  }

  function flip() {
    if (!current || flipped) return;
    const rank = rankOf(current.stamp.rarity);
    setFlipped(true);
    sfx.flip();
    later(() => {
      setFx({ key: Date.now(), rank });
      sfx.reveal(rank);
      if (rank >= 3) vibrate(rank === 4 ? [80, 50, 80, 50, 200] : 80);
      if (rank === 4) {
        setLegendary(true);
        later(() => setLegendary(false), 2200);
      }
    }, 260);
  }

  function next(dir = 1) {
    if (!flipped) return;
    sfx.next();
    setExitDir(dir);
    setFx(null);
    setLegendary(false);
    if (idx + 1 >= order.length) {
      setPhase('summary');
    } else {
      setIdx(idx + 1);
      setFlipped(false);
    }
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    if (Math.abs(info.offset.x) > 90 || Math.abs(info.velocity.x) > 500) next(info.offset.x > 0 ? 1 : -1);
  }

  function revealAll() {
    setFx(null);
    setLegendary(false);
    setPhase('summary');
    sfx.reveal(bestRank);
  }

  function toggleSound() {
    setSoundOn(!sound);
    setSound(!sound);
  }

  const shakeKey = fx && fx.rank >= 3 ? fx.key : 0;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Ouverture : ${boosterName}`}
      className="fixed inset-0 z-40 overflow-hidden bg-[#07040f]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Fond : halo aux couleurs du paquet, puis de la meilleure carte */}
      <motion.div
        className="absolute inset-0"
        animate={{
          background:
            phase === 'sealed'
              ? `radial-gradient(circle at 50% 45%, ${pack.a}55, transparent 60%)`
              : `radial-gradient(circle at 50% 45%, ${glow}${phase === 'charging' ? '77' : '44'}, transparent 65%)`,
        }}
        transition={{ duration: 0.8 }}
      />
      {(phase === 'charging' || phase === 'burst' || legendary) && <div className="pack-rays" style={{ ['--ray' as string]: `${glow}40` }} />}

      <button onClick={toggleSound} className="chip absolute right-3 top-3 z-50 rounded-full px-3 py-1.5 text-sm" aria-label={sound ? 'Couper le son' : 'Activer le son'}>
        {sound ? '🔊' : '🔇'}
      </button>

      <motion.div
        key={shakeKey}
        className="relative flex h-full flex-col items-center justify-center px-4"
        animate={shakeKey && !reduce ? { x: [0, -12, 11, -8, 6, -3, 0], y: [0, 6, -5, 4, -2, 0] } : {}}
        transition={{ duration: 0.5 }}
      >
        {/* ───── 1-2. Paquet ───── */}
        {(phase === 'sealed' || phase === 'charging') && (
          <div className="flex flex-col items-center">
            <motion.div
              drag={phase === 'sealed' && cards ? 'y' : false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.55}
              onDragEnd={(_, info) => info.offset.y < -70 && open()}
              initial={{ scale: 0.3, y: 200, rotate: -20, opacity: 0 }}
              animate={
                phase === 'charging'
                  ? { scale: [1, 1.08, 1.12], opacity: 1, y: 0, rotate: [0, -3, 3, -4, 4, -5, 5, -6, 6, 0], x: [0, -4, 4, -6, 6, -8, 8, -4, 0] }
                  : { scale: 1, y: [0, -12, 0], rotate: [-2, 2, -2], opacity: 1 }
              }
              transition={
                phase === 'charging'
                  ? { duration: 1.1, ease: 'easeIn' }
                  : { y: { repeat: Infinity, duration: 3, ease: 'easeInOut' }, rotate: { repeat: Infinity, duration: 4, ease: 'easeInOut' }, scale: { type: 'spring', damping: 12 }, opacity: { duration: 0.3 } }
              }
              className="relative cursor-grab touch-none active:cursor-grabbing"
              style={{ filter: phase === 'charging' ? `drop-shadow(0 0 40px ${glow})` : `drop-shadow(0 0 25px ${pack.a}aa)` }}
            >
              <button aria-label="Ouvrir le booster" className="block" disabled={!cards} onClick={open}>
                <BoosterPack name={boosterName} slug={boosterSlug} large />
              </button>
              {phase === 'charging' && (
                <motion.div
                  className="pointer-events-none absolute inset-0 rounded-[18px]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.3, 0.9] }}
                  transition={{ duration: 1.1 }}
                  style={{ background: `radial-gradient(circle, #fff, ${glow}88 40%, transparent 70%)`, mixBlendMode: 'screen' }}
                />
              )}
            </motion.div>
            <motion.p
              className="mt-8 flex flex-col items-center gap-1 text-center"
              animate={{ opacity: phase === 'sealed' ? 1 : 0 }}
            >
              {cards ? (
                <>
                  <motion.span animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 1.2 }} className="text-2xl">
                    ☝️
                  </motion.span>
                  <span className="font-serif text-sm font-bold uppercase tracking-[0.2em] text-white">Tire vers le haut</span>
                  <span className="text-xs text-muted">ou touche le paquet pour l’ouvrir</span>
                </>
              ) : (
                <span className="text-xs font-bold uppercase tracking-[0.3em] text-muted">Préparation…</span>
              )}
            </motion.p>
          </div>
        )}

        {/* ───── Déchirure ───── */}
        {phase === 'burst' && (
          <div className="relative">
            <motion.div className="absolute inset-0" initial={{ y: 0, rotate: 0 }} animate={{ y: -420, x: 80, rotate: 35, opacity: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }}>
              <BoosterPack name={boosterName} slug={boosterSlug} large part="top" />
            </motion.div>
            <motion.div initial={{ y: 0, scale: 1 }} animate={{ y: 420, scale: 0.85, opacity: 0 }} transition={{ duration: 0.75, ease: 'easeIn', delay: 0.1 }}>
              <BoosterPack name={boosterName} slug={boosterSlug} large part="body" />
            </motion.div>
            <Burst color={glow} count={40} power={1.6} seed={1} />
          </div>
        )}
        {phase === 'burst' && (
          <motion.div className="pointer-events-none fixed inset-0 bg-white" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} />
        )}

        {/* ───── 3. Pile de cartes ───── */}
        {phase === 'deck' && current && (
          <div className="flex w-full max-w-md flex-col items-center">
            <p className="mb-4 font-serif text-xs font-bold uppercase tracking-[0.3em] text-muted">
              Carte {idx + 1} / {order.length}
            </p>

            <div className="relative aspect-[5/7] w-[min(68vw,290px)]">
              {/* cartes restantes, face cachée */}
              {order.slice(idx + 1).map((c, k) => (
                <motion.div
                  key={c.userStampId}
                  className="card-back absolute inset-0"
                  initial={{ y: -300, opacity: 0 }}
                  animate={{ y: (k + 1) * 7, x: (k % 2 ? 1 : -1) * (k + 1) * 3, rotate: (k % 2 ? 1 : -1) * (k + 1) * 2.5, opacity: 1, scale: 1 - (k + 1) * 0.03 }}
                  transition={{ type: 'spring', damping: 16, delay: idx === 0 ? 0.08 * (order.length - k) : 0 }}
                  style={{ zIndex: 10 - k }}
                >
                  <div />
                </motion.div>
              ))}

              <AnimatePresence custom={exitDir}>
                <motion.div
                  key={current.userStampId}
                  className="absolute inset-0 z-20 [perspective:1200px]"
                  initial={{ y: idx === 0 ? -300 : 20, opacity: 0, scale: 0.9 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ x: exitDir * 520, rotate: exitDir * 25, opacity: 0, transition: { duration: 0.35 } }}
                  transition={{ type: 'spring', damping: 15, delay: idx === 0 ? 0.5 : 0 }}
                  drag={flipped ? 'x' : false}
                  dragSnapToOrigin
                  dragElastic={0.7}
                  onDragEnd={onDragEnd}
                  whileDrag={{ rotate: 6, scale: 1.03 }}
                >
                  {/* halo indicateur de rareté, visible avant même de retourner */}
                  {rankOf(current.stamp.rarity) >= 2 && (
                    <motion.div
                      className="pointer-events-none absolute -inset-5 rounded-[28px] blur-2xl"
                      style={{ background: RARITY_GLOW[current.stamp.rarity] }}
                      animate={{ opacity: flipped ? 0.35 : [0.25, 0.75, 0.25], scale: flipped ? 1 : [0.95, 1.05, 0.95] }}
                      transition={{ repeat: flipped ? 0 : Infinity, duration: 1.2 - rankOf(current.stamp.rarity) * 0.15 }}
                    />
                  )}
                  <motion.div
                    className="relative h-full w-full [transform-style:preserve-3d]"
                    animate={{ rotateY: flipped ? 180 : 0, scale: flipped ? [1, 1.12, 1] : 1 }}
                    transition={{ duration: 0.55, ease: 'easeInOut' }}
                  >
                    <button
                      aria-label={`Retourner la carte ${idx + 1}`}
                      onClick={flip}
                      className="card-back backface-hidden absolute inset-0 block"
                    >
                      <div>
                        <span className="card-back-logo">
                          <span className="font-serif text-3xl font-black text-white">TM</span>
                        </span>
                        <motion.span
                          className="absolute bottom-4 text-[10px] font-extrabold uppercase tracking-[0.3em] text-white/80"
                          animate={{ opacity: [0.4, 1, 0.4] }}
                          transition={{ repeat: Infinity, duration: 1.6 }}
                        >
                          Touche pour retourner
                        </motion.span>
                      </div>
                    </button>
                    <div className="backface-hidden absolute inset-0 [transform:rotateY(180deg)]">
                      <TradingCard
                        stamp={current.stamp}
                        tilt={false}
                        badge={current.isNew ? { label: 'Nouveau', tone: 'new' } : { label: 'Doublon', tone: 'dup' }}
                        onClick={() => onInspect(current.stamp)}
                      />
                    </div>
                  </motion.div>
                </motion.div>
              </AnimatePresence>

              {fx && <RevealFx key={fx.key} rank={fx.rank} color={RARITY_GLOW[current.stamp.rarity]} />}
            </div>

            {/* nom de rareté qui claque */}
            <div className="mt-6 h-9">
              <AnimatePresence mode="wait">
                {flipped && (
                  <motion.p
                    key={current.userStampId}
                    initial={{ scale: 2.2, opacity: 0, letterSpacing: '0.6em' }}
                    animate={{ scale: 1, opacity: 1, letterSpacing: '0.2em' }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ type: 'spring', damping: 12, delay: 0.25 }}
                    className="font-serif text-xl font-black uppercase"
                    style={{ color: RARITY_GLOW[current.stamp.rarity], textShadow: `0 0 18px ${RARITY_GLOW[current.stamp.rarity]}` }}
                  >
                    {RARITY_META[current.stamp.rarity].label}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <button onClick={revealAll} className="btn-dark rounded-full px-4 py-2 text-sm">
                Tout révéler
              </button>
              <button onClick={() => (flipped ? next(1) : flip())} className="btn-neon rounded-full px-6 py-2 text-sm">
                {flipped ? (idx + 1 < order.length ? 'Suivante →' : 'Voir mon tirage') : 'Retourner'}
              </button>
            </div>
            {flipped && <p className="mt-2 text-[11px] text-muted">Balaie la carte sur le côté pour passer à la suivante</p>}

            {/* plateau des cartes déjà vues */}
            <div className="mt-5 flex gap-2">
              {order.map((c, i) => (
                <motion.div
                  key={c.userStampId}
                  className="h-9 w-7 rounded-md border-2"
                  animate={{
                    opacity: i < idx || (i === idx && flipped) ? 1 : 0.25,
                    scale: i === idx ? 1.15 : 1,
                    borderColor: i < idx || (i === idx && flipped) ? RARITY_GLOW[c.stamp.rarity] : '#ffffff33',
                    boxShadow: i < idx || (i === idx && flipped) ? `0 0 10px ${RARITY_GLOW[c.stamp.rarity]}` : 'none',
                  }}
                  style={{ background: i < idx || (i === idx && flipped) ? `center/cover no-repeat url("${c.stamp.imageUrl}") , #1b1440` : '#1b1440' }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Moment légendaire */}
        <AnimatePresence>
          {legendary && (
            <motion.div className="pointer-events-none fixed inset-0 z-30 flex items-start justify-center pt-[9vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.p
                initial={{ scale: 0.2, rotate: -8, opacity: 0 }}
                animate={{ scale: [0.2, 1.25, 1], rotate: 0, opacity: 1 }}
                transition={{ duration: 0.6 }}
                className="text-gradient font-serif text-4xl font-black uppercase tracking-tight sm:text-6xl"
                style={{ filter: 'drop-shadow(0 0 20px rgba(255,200,61,.8))' }}
              >
                Légendaire !
              </motion.p>
              <Confetti />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ───── 4. Récapitulatif ───── */}
        {phase === 'summary' && (
          <div className="h-full w-full max-w-5xl overflow-y-auto py-14">
            <motion.h2
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className={`mb-1 text-center font-serif text-2xl font-black sm:text-3xl ${bestRank >= 3 ? 'text-gradient' : 'text-white'}`}
            >
              {bestRank >= 3 ? 'Tirage exceptionnel !' : bestRank === 2 ? 'Joli tirage !' : 'Ton tirage'}
            </motion.h2>
            <p className="mb-6 text-center text-sm text-muted">
              {order.filter((c) => c.isNew).length} nouvelle{order.filter((c) => c.isNew).length > 1 ? 's' : ''} carte{order.filter((c) => c.isNew).length > 1 ? 's' : ''} · touche une carte pour lire sa fiche
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {order.map((c, i) => (
                <motion.div
                  key={c.userStampId}
                  className="w-[44%] max-w-[190px] sm:w-[18%]"
                  initial={{ y: 80, opacity: 0, rotateY: 90 }}
                  animate={{ y: 0, opacity: 1, rotateY: 0 }}
                  transition={{ delay: 0.1 + i * 0.09, type: 'spring', damping: 14 }}
                >
                  <TradingCard stamp={c.stamp} badge={c.isNew ? { label: 'Nouveau', tone: 'new' } : { label: 'Doublon', tone: 'dup' }} onClick={() => onInspect(c.stamp)} />
                </motion.div>
              ))}
            </div>
            <div className="mt-8 flex justify-center">
              <motion.button initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.6, type: 'spring' }} onClick={onClose} className="btn-gold rounded-full px-8 py-3">
                Ranger dans ma collection
              </motion.button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ───────────── Effets ───────────── */

function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** Explosion de particules depuis le centre. */
function Burst({ color, count = 24, power = 1, seed = 1 }: { color: string; count?: number; power?: number; seed?: number }) {
  const parts = useMemo(() => {
    const r = rand(seed + count);
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + r() * 0.4;
      const dist = (120 + r() * 160) * power;
      return { dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist, size: 5 + r() * 9, white: r() < 0.35, star: r() < 0.4, dur: 0.7 + r() * 0.6 };
    });
  }, [count, power, seed]);
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-30">
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute block"
          style={{
            width: p.size,
            height: p.size,
            marginLeft: -p.size / 2,
            marginTop: -p.size / 2,
            background: p.white ? '#fff' : color,
            borderRadius: p.star ? 0 : '50%',
            clipPath: p.star ? 'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)' : undefined,
            boxShadow: `0 0 10px ${color}`,
          }}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{ x: p.dx, y: [0, p.dy, p.dy + 60], scale: [0, 1.3, 0.3], opacity: [1, 1, 0], rotate: p.star ? 180 : 0 }}
          transition={{ duration: p.dur, ease: 'easeOut' }}
        />
      ))}
    </div>
  );
}

/** Effet de révélation, gradué selon la rareté (0 = commun … 4 = légendaire). */
function RevealFx({ rank, color }: { rank: number; color: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      {rank >= 1 && <Burst color={color} count={10 + rank * 10} power={0.6 + rank * 0.3} seed={rank * 7} />}
      {rank >= 2 &&
        Array.from({ length: rank - 1 }, (_, i) => (
          <motion.div
            key={i}
            className="absolute left-1/2 top-1/2 h-40 w-40 rounded-full"
            style={{ marginLeft: -80, marginTop: -80, border: `4px solid ${color}`, boxShadow: `0 0 25px ${color}, inset 0 0 25px ${color}` }}
            initial={{ scale: 0.2, opacity: 1 }}
            animate={{ scale: 3.2 + i, opacity: 0 }}
            transition={{ duration: 0.8 + i * 0.15, delay: i * 0.12, ease: 'easeOut' }}
          />
        ))}
      {rank >= 3 && (
        <motion.div
          className="absolute -inset-10 rounded-3xl"
          style={{ background: `radial-gradient(circle, ${color}cc, transparent 65%)`, mixBlendMode: 'screen' }}
          initial={{ opacity: 0.9, scale: 0.6 }}
          animate={{ opacity: 0, scale: 1.6 }}
          transition={{ duration: 0.9 }}
        />
      )}
    </div>
  );
}

const CONFETTI_COLORS = ['#ffc83d', '#ff3d9a', '#2de2e6', '#8b5cff', '#3ef59b', '#ffffff'];

/** Pluie de confettis (moment légendaire). */
function Confetti() {
  const bits = useMemo(() => {
    const r = rand(42);
    return Array.from({ length: 60 }, (_, i) => ({
      left: r() * 100,
      delay: r() * 0.6,
      dur: 1.6 + r() * 1.2,
      rot: (r() - 0.5) * 720,
      drift: (r() - 0.5) * 160,
      w: 6 + r() * 6,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    }));
  }, []);
  return (
    <div className="absolute inset-0 overflow-hidden">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block rounded-[2px]"
          style={{ left: `${b.left}%`, width: b.w, height: b.w * 1.6, background: b.color }}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '105vh', x: b.drift, rotate: b.rot, opacity: [1, 1, 0.6] }}
          transition={{ duration: b.dur, delay: b.delay, ease: 'easeIn' }}
        />
      ))}
    </div>
  );
}

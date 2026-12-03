import { motion } from 'framer-motion';
import { useMemo } from 'react';

function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** Explosion de particules depuis le centre. */
export function Burst({ color, count = 24, power = 1, seed = 1 }: { color: string; count?: number; power?: number; seed?: number }) {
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

const CONFETTI_COLORS = ['#ffc83d', '#ff3d9a', '#2de2e6', '#8b5cff', '#3ef59b', '#ffffff'];

/** Pluie de confettis (moment légendaire). */
export function Confetti({ count = 60 }: { count?: number }) {
  const bits = useMemo(() => {
    const r = rand(42);
    return Array.from({ length: count }, (_, i) => ({
      left: r() * 100,
      delay: r() * 0.6,
      dur: 1.6 + r() * 1.2,
      rot: (r() - 0.5) * 720,
      drift: (r() - 0.5) * 160,
      w: 6 + r() * 6,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    }));
  }, [count]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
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

import { AnimatePresence, animate, motion } from 'framer-motion';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-2xl font-black tracking-tight text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex justify-center py-12" role="status" aria-label="Chargement…">
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/10 border-t-neon-pink border-r-gold" />
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return <p className="mb-3 rounded-xl border border-stamp-red/40 bg-stamp-red/15 p-3 text-sm text-[#ffb3ab]">{message}</p>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="mb-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm font-semibold text-gold">{children}</p>;
}

export function Select({ label, value, onChange, options, allLabel = 'Tous' }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; allLabel?: string }) {
  return (
    <label className="flex flex-col text-[10px] font-bold uppercase tracking-wider text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-sm font-normal normal-case tracking-normal text-white">
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  const id = useId();
  return (
    <div className="inline-flex rounded-full border border-white/10 bg-white/5 p-1 text-sm font-bold" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={`relative rounded-full px-3.5 py-1 transition-colors ${value === o.value ? 'text-ink' : 'text-muted hover:text-white'}`}>
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-gradient-to-r from-gold to-[#ff9a3d] shadow-[0_0_14px_rgba(255,200,61,.45)]" transition={{ type: 'spring', damping: 22, stiffness: 320 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Rangée de pastilles défilante (filtres), avec pastille active animée. */
export function PillTabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[] }) {
  const id = useId();
  return (
    <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={`relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${value === o.value ? 'text-white' : 'chip text-muted hover:text-white'}`}>
          {value === o.value && <motion.span layoutId={`pill-${id}`} className="absolute inset-0 rounded-full bg-gradient-to-r from-neon-pink to-neon-violet shadow-[0_0_16px_rgba(255,61,154,.45)]" transition={{ type: 'spring', damping: 22, stiffness: 300 }} />}
          <span className="relative">
            {o.label}
            {o.count != null && <span className="ml-1 opacity-70">{o.count.toLocaleString('fr-FR')}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

/** Pastille d'avatar générée à partir du pseudo (robot pour les bots). */
export function Avatar({ name, bot, size = 28 }: { name: string; bot?: boolean; size?: number }) {
  let h = 0;
  for (const ch of name) h = (h * 37 + ch.charCodeAt(0)) % 360;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-black text-white shadow"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, hsl(${h} 85% 60%), hsl(${(h + 60) % 360} 80% 42%))` }}
      title={bot ? `${name} (collectionneur virtuel)` : name}
    >
      {bot ? '🤖' : name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export type ToastTone = 'success' | 'coins' | 'error' | 'info';
export interface ToastMsg {
  id: number;
  text: ReactNode;
  tone: ToastTone;
}

/** État d'une notification éphémère : `show(texte, ton)`. */
export function useToast() {
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const show = (text: ReactNode, tone: ToastTone = 'success') => setToast({ id: Date.now(), text, tone });
  return { toast, show, clear: () => setToast(null) };
}

const TOAST_STYLE: Record<ToastTone, { icon: string; ring: string }> = {
  success: { icon: '✅', ring: 'from-uncommon to-neon-cyan' },
  coins: { icon: '🪙', ring: 'from-gold to-[#ff9a3d]' },
  error: { icon: '⚠️', ring: 'from-stamp-red to-neon-pink' },
  info: { icon: '📬', ring: 'from-neon-violet to-neon-cyan' },
};

/** Notification qui tombe du haut de l'écran puis disparaît. */
export function Toast({ toast, onDone }: { toast: ToastMsg | null; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => done.current(), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ y: -40, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -30, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', damping: 16 }}
            className={`pointer-events-auto max-w-md rounded-2xl bg-gradient-to-r p-[2px] shadow-2xl ${TOAST_STYLE[toast.tone].ring}`}
            onClick={onDone}
          >
            <div className="flex items-center gap-3 rounded-[14px] bg-[#140e30]/95 px-4 py-3 text-sm text-white backdrop-blur">
              <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: [0, 1.4, 1], rotate: 0 }} transition={{ delay: 0.1 }} className="text-xl">
                {TOAST_STYLE[toast.tone].icon}
              </motion.span>
              <span className="min-w-0">{toast.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Jauge circulaire à dégradé, animée à l'affichage. */
export function ProgressRing({ value, size = 96, stroke = 9, colors = ['#ffc83d', '#ff3d9a', '#8b5cff'], children }: { value: number; size?: number; stroke?: number; colors?: string[]; children?: ReactNode }) {
  const id = useId();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {colors.map((col, i) => (
              <stop key={i} offset={`${(i / Math.max(1, colors.length - 1)) * 100}%`} stopColor={col} />
            ))}
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
          style={{ filter: `drop-shadow(0 0 6px ${colors[0]}88)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** Nombre qui défile jusqu'à sa valeur. */
export function CountUp({ value, format = (n: number) => Math.round(n).toLocaleString('fr-FR') }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const ctl = animate(from.current, value, { duration: 0.9, ease: 'easeOut', onUpdate: (v) => setShown(v) });
    from.current = value;
    return () => ctl.stop();
  }, [value]);
  return <>{format(shown)}</>;
}

/** Bouton « Voir plus » qui se déclenche aussi tout seul quand il arrive à l'écran (défilement infini). */
export function InfiniteMore({ onMore, loading, label }: { onMore: () => void; loading: boolean; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onMore);
  cb.current = onMore;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && cb.current(), { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="mt-6 text-center">
      <button onClick={onMore} disabled={loading} className="btn-neon rounded-full px-6 py-2.5 text-sm disabled:opacity-60">
        {loading ? 'Chargement…' : label}
      </button>
    </div>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { useApi } from '../lib/useApi';
import { useFacets } from '../lib/useStamps';
import type { Stamp } from '../lib/types';
import { RARITY_GLOW, RARITY_META } from '../lib/rarity';
import { TradingCard } from '../components/TradingCard';
import { Segmented } from '../components/ui';

const SHOWCASE = ['guyane-britannique-1856-1c-magenta', 'gb-1840-penny-black', 'usa-1918-inverted-jenny', 'ceres-1849-1f-vermillon', 'suisse-1845-colombe-de-bale'];

const FEATURES = [
  { icon: '🎴', title: 'Ouvre', text: 'des boosters de 5 cartes' },
  { icon: '✨', title: 'Chasse', text: 'les légendaires à 1 %' },
  { icon: '🏆', title: 'Complète', text: 'tes albums' },
  { icon: '🔁', title: 'Échange', text: 'et revends à la Bourse' },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const vitrine = useApi<{ chosen: Stamp[]; top: Stamp[]; wall: Stamp[] }>(`/stamps/showcase?slugs=${SHOWCASE.join(',')}`);
  const facets = useFacets();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errKey, setErrKey] = useState(0);
  const [busy, setBusy] = useState(false);

  // Vitrine : les timbres mythiques choisis, à défaut les plus rares du catalogue.
  const showcase = useMemo(() => {
    const chosen = vitrine.data?.chosen ?? [];
    const picked = SHOWCASE.map((slug) => chosen.find((s) => s.slug === slug)).filter((s): s is Stamp => !!s);
    for (const s of vitrine.data?.top ?? []) if (picked.length < 5 && !picked.some((p) => p.id === s.id)) picked.push(s);
    return picked.slice(0, 5);
  }, [vitrine.data]);
  // Mur de timbres qui défile en fond : uniquement des images réelles.
  const wall = vitrine.data?.wall ?? [];

  // La carte du centre change toutes les 3 s.
  const [front, setFront] = useState(0);
  useEffect(() => {
    if (showcase.length < 2) return;
    const t = window.setInterval(() => setFront((f) => (f + 1) % showcase.length), 3000);
    return () => clearInterval(t);
  }, [showcase.length]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password, username);
    } catch (err) {
      setError((err as Error).message);
      setErrKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  const input =
    'w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white placeholder:text-muted outline-none transition focus:border-neon-pink focus:bg-white/[.08] focus:shadow-[0_0_0_3px_rgba(255,61,154,.25)]';
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-8 overflow-hidden p-4 py-10 lg:flex-row lg:gap-16">
      <div className="aurora" aria-hidden>
        <i />
        <i />
        <i />
      </div>

      {/* Mur de vrais timbres qui défile */}
      {wall.length > 6 && (
        <div className="pointer-events-none absolute inset-0 -z-0 flex -rotate-6 scale-125 flex-col justify-center gap-6 opacity-[.13]" aria-hidden>
          {[0, 1, 2].map((row) => (
            <div key={row} className={`flex w-max gap-6 ${row % 2 ? 'wall-right' : 'wall-left'}`}>
              {[...wall, ...wall].slice(row * 7, row * 7 + 24).map((s, i) => (
                <img key={i} src={s.imageUrl} alt="" className="h-28 w-24 rounded-md object-contain" />
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center">
        <motion.h1
          initial={{ scale: 0.6, opacity: 0, rotate: -4 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', damping: 10 }}
          className="text-center font-serif text-[44px] font-black uppercase leading-[0.9] tracking-tight text-white sm:text-7xl"
        >
          Phila<span className="text-gradient">dex</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-3 max-w-sm text-center text-sm text-muted">
          Le jeu de cartes des vrais timbres de l’histoire.{' '}
          {facets ? `Plus de ${(Math.floor(facets.total / 1000) * 1000).toLocaleString('fr-FR')} timbres à collectionner.` : 'Des milliers de timbres à collectionner.'}
        </motion.p>

        {/* Éventail de cartes qui tourne */}
        <div className="relative mt-6 h-[250px] w-[320px] sm:h-[300px] sm:w-[420px]">
          {showcase.map((s, i) => {
            const n = showcase.length;
            let pos = (i - front + n) % n;
            if (pos > n / 2) pos -= n; // -2 … 2, 0 = devant
            const abs = Math.abs(pos);
            return (
              <motion.div
                key={s.id}
                className="absolute left-1/2 top-2 w-32 sm:w-40"
                animate={{ x: `${-50 + pos * 52}%`, y: abs * 16, rotate: pos * 10, scale: 1 - abs * 0.1, opacity: abs > 2 ? 0 : 1 - abs * 0.15 }}
                transition={{ type: 'spring', damping: 18, stiffness: 120 }}
                style={{ zIndex: 10 - abs }}
              >
                <TradingCard stamp={s} size="md" tilt={pos === 0} />
                {pos === 0 && (
                  <motion.span
                    key={front}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-black uppercase tracking-widest"
                    style={{ color: RARITY_GLOW[s.rarity], textShadow: `0 0 12px ${RARITY_GLOW[s.rarity]}` }}
                  >
                    {RARITY_META[s.rarity].label}
                  </motion.span>
                )}
              </motion.div>
            );
          })}
        </div>

        <div className="mt-8 grid w-full max-w-sm grid-cols-4 gap-2">
          {FEATURES.map((f, i) => (
            <motion.div key={f.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.08 }} className="text-center">
              <motion.span animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.4, delay: i * 0.3 }} className="block text-2xl">
                {f.icon}
              </motion.span>
              <span className="block text-[11px] font-black text-white">{f.title}</span>
              <span className="block text-[10px] leading-tight text-muted">{f.text}</span>
            </motion.div>
          ))}
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, type: 'spring', damping: 16 }} className="relative z-10 w-full max-w-sm">
        <div className="rounded-[24px] bg-gradient-to-br from-neon-pink via-neon-violet to-neon-cyan p-[2px] shadow-[0_20px_60px_-20px_rgba(255,61,154,.6)]">
          <motion.form key={errKey} animate={errKey ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }} onSubmit={submit} className="space-y-3 rounded-[22px] bg-[#130d2c]/95 p-5 backdrop-blur">
            <div className="flex justify-center">
              <Segmented
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setError(null);
                }}
                options={[
                  { value: 'register', label: 'Inscription' },
                  { value: 'login', label: 'Connexion' },
                ]}
              />
            </div>
            <AnimatePresence initial={false}>
              {mode === 'register' && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <input required minLength={2} placeholder="Pseudo" autoComplete="nickname" value={username} onChange={(e) => setUsername(e.target.value)} className={input} />
                </motion.div>
              )}
            </AnimatePresence>
            <input required type="email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
            <div className="relative">
              <input
                required
                type={showPwd ? 'text' : 'password'}
                minLength={6}
                placeholder="Mot de passe (6 caractères min.)"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${input} pr-12`}
              />
              <button type="button" onClick={() => setShowPwd((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-lg" aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
                {showPwd ? '🙈' : '👁️'}
              </button>
            </div>
            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-lg bg-stamp-red/15 px-3 py-2 text-sm text-[#ff9b90]">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
            <motion.button whileTap={{ scale: 0.97 }} disabled={busy} className="btn-neon relative w-full overflow-hidden rounded-xl py-3.5 text-base disabled:opacity-70">
              <span className="shine pointer-events-none absolute inset-0 opacity-50" />
              <span className="relative flex items-center justify-center gap-2">
                {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
                {mode === 'register' ? 'Commencer ma collection' : 'Se connecter'}
              </span>
            </motion.button>
            {mode === 'register' && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-center gap-2 rounded-xl bg-gold/10 px-3 py-2 text-center text-xs font-bold text-gold">
                <motion.span animate={{ rotate: [0, -15, 15, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>
                  🎁
                </motion.span>
                3 boosters offerts + 500 pièces à l’inscription
              </motion.p>
            )}
          </motion.form>
        </div>
      </motion.div>
    </div>
  );
}

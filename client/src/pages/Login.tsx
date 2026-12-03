import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../auth';
import { useApi } from '../lib/useApi';
import type { Stamp } from '../lib/types';
import { TradingCard } from '../components/TradingCard';
import { Segmented } from '../components/ui';

const SHOWCASE = ['guyane-britannique-1856-1c-magenta', 'gb-1840-penny-black', 'usa-1918-inverted-jenny'];

export function LoginPage() {
  const { login, register } = useAuth();
  const cat = useApi<{ stamps: Stamp[] }>('/stamps');
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const showcase = SHOWCASE.map((slug) => cat.data?.stamps.find((s) => s.slug === slug)).filter((s): s is Stamp => !!s);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password, username);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input = 'w-full rounded-xl border border-line bg-panel px-3 py-2.5 text-white placeholder:text-muted';
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-4 lg:flex-row lg:gap-16">
      <div className="flex flex-col items-center">
        <h1 className="text-center font-serif text-4xl font-black tracking-wide text-white sm:text-5xl">
          TIMBRES <span className="text-gold">MASTERS</span>
        </h1>
        <p className="mt-2 max-w-sm text-center text-sm text-muted">Le jeu de cartes des vrais timbres de l’histoire postale. Collectionnez, comparez les cotes, affrontez les autres collectionneurs.</p>
        <div className="relative mt-6 h-64 w-72 sm:h-80 sm:w-96">
          {showcase.map((s, i) => (
            <motion.div
              key={s.id}
              className="absolute left-1/2 top-0 w-36 sm:w-44"
              initial={{ opacity: 0, y: 40, x: '-50%', rotate: 0 }}
              animate={{ opacity: 1, y: i === 1 ? 0 : 18, x: `${-50 + (i - 1) * 62}%`, rotate: (i - 1) * 12 }}
              transition={{ delay: 0.2 + i * 0.12, type: 'spring', damping: 14 }}
              style={{ zIndex: i === 1 ? 3 : 1 }}
            >
              <TradingCard stamp={s} size="md" />
            </motion.div>
          ))}
        </div>
      </div>
      <motion.form initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} onSubmit={submit} className="panel w-full max-w-sm space-y-3 p-5">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'register', label: 'Inscription' }, { value: 'login', label: 'Connexion' }]} />
        {mode === 'register' && <input required minLength={2} placeholder="Pseudo" value={username} onChange={(e) => setUsername(e.target.value)} className={input} />}
        <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        <input required type="password" minLength={6} placeholder="Mot de passe (6 caractères min.)" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        {error && <p className="text-sm text-[#ff9b90]">{error}</p>}
        <button disabled={busy} className="btn-gold w-full rounded-xl py-3 disabled:opacity-60">
          {busy ? '…' : mode === 'register' ? 'Commencer ma collection' : 'Se connecter'}
        </button>
        {mode === 'register' && <p className="text-center text-xs text-muted">🎁 3 boosters offerts + 500 pièces à l’inscription</p>}
      </motion.form>
    </div>
  );
}

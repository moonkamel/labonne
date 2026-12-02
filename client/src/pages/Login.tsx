import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../auth';

export function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <motion.div animate={{ rotate: [-4, 4, -4] }} transition={{ repeat: Infinity, duration: 4 }} className="mb-2 text-6xl">
            📮
          </motion.div>
          <h1 className="font-serif text-4xl font-bold">
            Timbres <span className="text-stamp-red">Masters</span>
          </h1>
          <p className="mt-1 text-sm text-sepia">Collectionnez les vrais timbres de l’histoire postale.</p>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-3xl bg-white/80 p-5 shadow-lg">
          <div className="flex rounded-full bg-paper-dark p-1 text-sm font-semibold">
            {(['register', 'login'] as const).map((m) => (
              <button type="button" key={m} onClick={() => setMode(m)} className={`flex-1 rounded-full py-1.5 ${mode === m ? 'bg-ink text-paper' : ''}`}>
                {m === 'register' ? 'Inscription' : 'Connexion'}
              </button>
            ))}
          </div>
          {mode === 'register' && (
            <input required minLength={2} placeholder="Pseudo" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full rounded-xl border border-ink/15 px-3 py-2.5" />
          )}
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-ink/15 px-3 py-2.5" />
          <input required type="password" minLength={6} placeholder="Mot de passe (6 caractères min.)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-ink/15 px-3 py-2.5" />
          {error && <p className="text-sm text-stamp-red">{error}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-stamp-red py-3 font-bold text-white disabled:opacity-60">
            {busy ? '…' : mode === 'register' ? 'Créer mon album' : 'Se connecter'}
          </button>
          {mode === 'register' && <p className="text-center text-xs text-sepia">🎁 3 boosters offerts + 500 pièces à l’inscription</p>}
        </form>
      </motion.div>
    </div>
  );
}

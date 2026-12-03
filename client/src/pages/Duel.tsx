import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { CollectionItem, Stamp } from '../lib/types';
import { formatEur } from '../lib/rarity';
import { TradingCard } from '../components/TradingCard';
import { ErrorBox, Loading, PageTitle, Segmented } from '../components/ui';

interface DuelResult {
  duel: { result: 'WIN' | 'LOSS' | 'DRAW'; reason: 'COTE' | 'RARITY' | 'YEAR' | 'IDENTICAL'; reasonText: string; reward: number; opponentName: string };
  playerStamp: Stamp;
  opponentStamp: Stamp;
  coins: number;
}

const RESULT_TEXT = { WIN: 'VICTOIRE', LOSS: 'DÉFAITE', DRAW: 'ÉGALITÉ' };
const HL = { COTE: 'cote', RARITY: undefined, YEAR: 'year', IDENTICAL: undefined } as const;

export function DuelPage() {
  const { patchUser } = useAuth();
  const col = useApi<{ items: CollectionItem[] }>('/collection');
  const history = useApi<{ duels: { id: string; result: string; opponentName: string; reward: number; playerStamp?: Stamp; opponentStamp?: Stamp }[]; stats: Record<string, number> }>('/duels');
  const [selected, setSelected] = useState<Stamp | null>(null);
  const [mode, setMode] = useState<'AI' | 'PVP'>('AI');
  const [result, setResult] = useState<DuelResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cards = useMemo(() => [...(col.data?.items ?? [])].sort((a, b) => b.stamp.coteEur - a.stamp.coteEur), [col.data]);

  async function fight() {
    if (!selected) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<DuelResult>('/duels', { method: 'POST', json: { stampId: selected.id, mode } });
      setResult(r);
      patchUser({ coins: r.coins });
      history.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const s = history.data?.stats ?? {};
  return (
    <div>
      <PageTitle
        title="Arène"
        subtitle="La cote la plus élevée gagne. Égalité : la rareté, puis l’ancienneté tranchent."
        right={
          <div className="panel shrink-0 px-3 py-1.5 text-center text-xs">
            <span className="text-uncommon">{s.WIN ?? 0} V</span> · <span className="text-muted">{s.DRAW ?? 0} N</span> · <span className="text-stamp-red">{s.LOSS ?? 0} D</span>
          </div>
        }
      />
      {err && <ErrorBox message={err} />}

      <div className="panel sticky top-16 z-20 mb-4 flex flex-wrap items-center gap-3 p-3 backdrop-blur">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'AI', label: '🤖 IA' }, { value: 'PVP', label: '👥 Joueur' }]} />
        <span className="min-w-0 flex-1 truncate text-sm text-muted">{selected ? <>Votre champion : <b className="text-white">{selected.name}</b></> : 'Choisissez votre carte'}</span>
        <button onClick={fight} disabled={!selected || busy} className="btn-gold rounded-xl px-5 py-2 disabled:opacity-40">
          ⚔️ Combattre
        </button>
      </div>

      {col.loading && <Loading />}
      {col.data?.items.length === 0 && <p className="py-10 text-center text-muted">Il vous faut au moins une carte : ouvrez un booster !</p>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
        {cards.map((i) => (
          <TradingCard key={i.stamp.id} stamp={i.stamp} count={i.count} highlight="cote" selected={selected?.id === i.stamp.id} onClick={() => setSelected(i.stamp)} />
        ))}
      </div>

      {history.data && history.data.duels.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-serif text-lg font-bold text-white">Derniers duels</h2>
          <ul className="space-y-1.5 text-sm">
            {history.data.duels.slice(0, 8).map((d) => (
              <li key={d.id} className="panel flex items-center justify-between gap-2 rounded-xl px-3 py-2">
                <span className="truncate text-muted">
                  <b className="text-white">{d.playerStamp?.name}</b> vs {d.opponentStamp?.name}
                </span>
                <span className={`shrink-0 font-bold ${d.result === 'WIN' ? 'text-uncommon' : d.result === 'LOSS' ? 'text-stamp-red' : 'text-muted'}`}>
                  {d.result === 'WIN' ? 'V' : d.result === 'LOSS' ? 'D' : 'N'} +{d.reward}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AnimatePresence>
        {result && (
          <motion.div className="fixed inset-0 z-50 overflow-y-auto bg-[radial-gradient(circle_at_50%_45%,#3a2a10,#07090d_70%)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setResult(null)}>
            <div className="flex min-h-full flex-col items-center justify-center p-4 text-center" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-center gap-1 sm:gap-6">
                <DuelSide stamp={result.playerStamp} label="Vous" from={-240} state={result.duel.result === 'WIN' ? 'win' : result.duel.result === 'LOSS' ? 'lose' : 'draw'} hl={HL[result.duel.reason]} />
                <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 1.8, 1] }} transition={{ delay: 0.6 }} className="font-serif text-2xl font-black text-gold sm:text-5xl">
                  VS
                </motion.span>
                <DuelSide stamp={result.opponentStamp} label={result.duel.opponentName} from={240} state={result.duel.result === 'LOSS' ? 'win' : result.duel.result === 'WIN' ? 'lose' : 'draw'} hl={HL[result.duel.reason]} />
              </div>
              <motion.div initial={{ opacity: 0, y: 20, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 1.3, type: 'spring' }}>
                <p className={`mt-6 font-serif text-4xl font-black tracking-widest ${result.duel.result === 'WIN' ? 'text-gold' : result.duel.result === 'LOSS' ? 'text-stamp-red' : 'text-white'}`}>
                  {RESULT_TEXT[result.duel.result]}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {formatEur(result.playerStamp.coteEur)} contre {formatEur(result.opponentStamp.coteEur)} · {result.duel.reasonText}
                </p>
                <p className="mt-2 font-bold text-gold">+{result.duel.reward} pièces</p>
                <button onClick={() => setResult(null)} className="btn-gold mt-5 rounded-full px-7 py-2.5">
                  Continuer
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DuelSide({ stamp, label, from, state, hl }: { stamp: Stamp; label: string; from: number; state: 'win' | 'lose' | 'draw'; hl?: 'cote' | 'year' }) {
  return (
    <motion.div
      className="flex w-[40vw] max-w-[220px] flex-col items-center"
      initial={{ x: from, opacity: 0, rotate: from > 0 ? 20 : -20 }}
      animate={{ x: 0, opacity: state === 'lose' ? [0, 1, 0.55] : 1, rotate: 0, scale: state === 'win' ? [1, 1, 1.08] : state === 'lose' ? [1, 1, 0.92] : 1 }}
      transition={{ duration: 1.3, times: [0, 0.6, 1] }}
    >
      <p className="mb-2 w-full truncate text-xs font-bold uppercase tracking-widest text-muted">{label}</p>
      <TradingCard stamp={stamp} highlight={hl} tilt={false} />
    </motion.div>
  );
}

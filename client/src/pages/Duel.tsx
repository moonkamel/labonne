import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { CollectionItem, Stamp } from '../lib/types';
import { RARITY_META, formatEur } from '../lib/rarity';
import { StampCard } from '../components/StampCard';
import { RarityBadge } from '../components/RarityBadge';
import { ErrorBox, Loading, PageTitle } from '../components/ui';

interface DuelResult {
  duel: { result: 'WIN' | 'LOSS' | 'DRAW'; reasonText: string; reward: number; opponentName: string };
  playerStamp: Stamp;
  opponentStamp: Stamp;
  coins: number;
}

const RESULT_TEXT = { WIN: '🏆 Victoire !', LOSS: 'Défaite…', DRAW: 'Égalité' };

export function DuelPage() {
  const { patchUser } = useAuth();
  const col = useApi<{ items: CollectionItem[] }>('/collection');
  const history = useApi<{ duels: { id: string; result: string; opponentName: string; reward: number; playerStamp?: Stamp; opponentStamp?: Stamp }[]; stats: Record<string, number> }>('/duels');
  const [selected, setSelected] = useState<Stamp | null>(null);
  const [mode, setMode] = useState<'AI' | 'PVP'>('AI');
  const [result, setResult] = useState<DuelResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cards = useMemo(
    () => [...(col.data?.items ?? [])].sort((a, b) => b.stamp.coteEur - a.stamp.coteEur),
    [col.data],
  );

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
        title="Duels"
        subtitle="La cote la plus élevée gagne. Égalité : la rareté, puis l’ancienneté tranchent."
        right={<span className="text-right text-xs text-sepia">V {s.WIN ?? 0} · N {s.DRAW ?? 0} · D {s.LOSS ?? 0}</span>}
      />
      {err && <ErrorBox message={err} />}

      <div className="sticky top-16 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-paper/95 p-3 shadow-sm backdrop-blur">
        <div className="flex rounded-full bg-paper-dark p-1 text-sm font-semibold">
          {(['AI', 'PVP'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1 ${mode === m ? 'bg-ink text-paper' : ''}`}>
              {m === 'AI' ? '🤖 IA' : '👥 Joueur'}
            </button>
          ))}
        </div>
        <span className="flex-1 truncate text-sm">{selected ? `Carte : ${selected.name}` : 'Choisissez une carte ci-dessous'}</span>
        <button onClick={fight} disabled={!selected || busy} className="rounded-xl bg-stamp-red px-5 py-2 font-bold text-white disabled:opacity-40">
          ⚔️ Combattre
        </button>
      </div>

      {col.loading && <Loading />}
      {col.data?.items.length === 0 && <p className="py-10 text-center text-sepia">Il vous faut au moins une carte : ouvrez un booster !</p>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
        {cards.map((i) => (
          <StampCard key={i.stamp.id} size="sm" stamp={i.stamp} count={i.count} selected={selected?.id === i.stamp.id} onClick={() => setSelected(i.stamp)} />
        ))}
      </div>

      {history.data && history.data.duels.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-serif text-lg font-bold">Derniers duels</h2>
          <ul className="space-y-1.5 text-sm">
            {history.data.duels.slice(0, 8).map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/60 px-3 py-2">
                <span className="truncate">
                  {d.playerStamp?.name} <span className="text-sepia">vs</span> {d.opponentStamp?.name}
                </span>
                <span className={`shrink-0 font-bold ${d.result === 'WIN' ? 'text-uncommon' : d.result === 'LOSS' ? 'text-stamp-red' : ''}`}>
                  {d.result === 'WIN' ? 'V' : d.result === 'LOSS' ? 'D' : 'N'} +{d.reward}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AnimatePresence>
        {result && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/95 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setResult(null)}>
            <div className="w-full max-w-md text-center text-paper" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-center gap-3">
                <DuelSide stamp={result.playerStamp} label="Vous" from={-200} winner={result.duel.result === 'WIN'} />
                <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1] }} transition={{ delay: 0.5 }} className="font-serif text-3xl font-bold text-legendary">
                  VS
                </motion.span>
                <DuelSide stamp={result.opponentStamp} label={result.duel.opponentName} from={200} winner={result.duel.result === 'LOSS'} />
              </div>
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }}>
                <p className="mt-6 font-serif text-3xl font-bold">{RESULT_TEXT[result.duel.result]}</p>
                <p className="mt-1 text-sm opacity-80">{result.duel.reasonText}</p>
                <p className="mt-2 font-bold text-legendary">+{result.duel.reward} pièces</p>
                <button onClick={() => setResult(null)} className="mt-5 rounded-full bg-paper px-6 py-2 font-bold text-ink">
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

function DuelSide({ stamp, label, from, winner }: { stamp: Stamp; label: string; from: number; winner: boolean }) {
  return (
    <motion.div
      className="flex w-36 min-w-0 flex-col items-center"
      initial={{ x: from, opacity: 0, rotate: from > 0 ? 15 : -15 }}
      animate={{ x: 0, opacity: 1, rotate: 0, scale: winner ? [1, 1, 1.1] : [1, 1, 0.9] }}
      transition={{ duration: 1.2, times: [0, 0.6, 1] }}
    >
      <p className="mb-1 w-full truncate text-xs uppercase tracking-wider opacity-70">{label}</p>
      <img src={stamp.imageUrl} alt={stamp.name} className={`h-36 max-w-full rounded object-contain glow-${stamp.rarity} ${winner ? '' : 'opacity-80'}`} />
      <p className="mt-2 line-clamp-2 font-serif text-xs">{stamp.name}</p>
      <p className="font-bold text-legendary">{formatEur(stamp.coteEur)}</p>
      <RarityBadge rarity={stamp.rarity} className="mt-1" />
      <span className="sr-only">{RARITY_META[stamp.rarity].label}</span>
    </motion.div>
  );
}

import { motion } from 'framer-motion';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Album, Stamp } from '../lib/types';
import { ErrorBox, Loading, PageTitle } from '../components/ui';
import { StampModal } from '../components/StampModal';

export function AlbumsPage() {
  const { patchUser } = useAuth();
  const albums = useApi<{ albums: Album[] }>('/albums');
  const cat = useApi<{ stamps: Stamp[] }>('/stamps');
  const col = useApi<{ items: { stamp: Stamp }[] }>('/collection');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [open, setOpen] = useState<Stamp | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const owned = new Set(col.data?.items.map((i) => i.stamp.id));
  const byId = new Map(cat.data?.stamps.map((s) => [s.id, s]));

  async function claim(a: Album) {
    try {
      const r = await api<{ reward: number; coins: number }>(`/albums/${a.id}/claim`, { method: 'POST' });
      patchUser({ coins: r.coins });
      setMsg(`🏆 Album « ${a.name} » complété : +${r.reward} pièces !`);
      albums.reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <div>
      <PageTitle title="Albums" subtitle="Complétez un album pour gagner une récompense." />
      {msg && <p className="mb-3 rounded-xl bg-legendary/20 p-3 text-sm font-semibold">{msg}</p>}
      {albums.loading && <Loading />}
      {albums.error && <ErrorBox message={albums.error} />}
      <div className="space-y-3">
        {albums.data?.albums.map((a) => {
          const pct = Math.round((a.owned / a.total) * 100);
          return (
            <div key={a.id} className="rounded-3xl bg-white/75 p-4 shadow-sm">
              <button className="w-full text-left" onClick={() => setExpanded(expanded === a.id ? null : a.id)}>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold">{a.name}</h2>
                  <span className="text-sm font-semibold">
                    {a.owned}/{a.total}
                  </span>
                </div>
                <p className="text-sm text-sepia">{a.description}</p>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-paper-dark" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <motion.div className={`h-full rounded-full ${a.complete ? 'bg-legendary' : 'bg-stamp-red'}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} />
                </div>
                <div className="mt-1.5 flex justify-between text-xs text-sepia">
                  <span>{pct} %</span>
                  <span>Récompense : 🪙 {a.rewardCoins}</span>
                </div>
              </button>
              {a.complete && !a.claimed && (
                <button onClick={() => claim(a)} className="mt-3 w-full rounded-xl bg-legendary py-2 font-bold">
                  Réclamer la récompense
                </button>
              )}
              {a.claimed && <p className="mt-2 text-center text-sm font-semibold text-uncommon">✔ Récompense obtenue</p>}
              {expanded === a.id && (
                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {a.stampIds.map((id) => {
                    const s = byId.get(id);
                    if (!s) return null;
                    const has = owned.has(id);
                    return (
                      <button
                        key={id}
                        title={has ? s.name : 'Emplacement vide'}
                        onClick={() => has && setOpen(s)}
                        className={`flex aspect-[4/5] items-center justify-center rounded-lg border-2 border-dashed ${has ? `border-transparent glow-${s.rarity}` : 'border-ink/20'}`}
                      >
                        {has ? <img src={s.imageUrl} alt={s.name} className="h-full w-full object-contain" /> : <span className="text-xs text-ink/30">{s.year}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <StampModal stamp={open} onClose={() => setOpen(null)} />
    </div>
  );
}

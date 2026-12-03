import { motion } from 'framer-motion';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Album, Stamp } from '../lib/types';
import { ErrorBox, Loading, Notice, PageTitle } from '../components/ui';
import { StampModal } from '../components/StampModal';
import { TradingCard } from '../components/TradingCard';

export function AlbumsPage() {
  const { patchUser } = useAuth();
  const albums = useApi<{ albums: Album[] }>('/albums');
  const cat = useApi<{ stamps: Stamp[] }>('/stamps');
  const col = useApi<{ items: { stamp: Stamp; count: number }[] }>('/collection');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [open, setOpen] = useState<Stamp | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const owned = new Map(col.data?.items.map((i) => [i.stamp.id, i.count]));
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
      {msg && <Notice>{msg}</Notice>}
      {albums.loading && <Loading />}
      {albums.error && <ErrorBox message={albums.error} />}
      <div className="space-y-3">
        {albums.data?.albums.map((a) => {
          const pct = Math.round((a.owned / a.total) * 100);
          const preview = a.stampIds.map((id) => byId.get(id)).filter((s): s is Stamp => !!s && owned.has(s.id)).slice(0, 3);
          return (
            <div key={a.id} className={`panel p-4 ${a.complete ? 'border-gold/60' : ''}`}>
              <button className="flex w-full items-center gap-4 text-left" onClick={() => setExpanded(expanded === a.id ? null : a.id)}>
                <div className="relative hidden h-24 w-24 shrink-0 sm:block">
                  {preview.map((s, i) => (
                    <img key={s.id} src={s.imageUrl} alt="" className="absolute h-20 w-16 rounded border border-white/20 bg-panel object-contain shadow" style={{ left: i * 12, top: i * 4, rotate: `${(i - 1) * 8}deg` }} />
                  ))}
                  {preview.length === 0 && <div className="flex h-20 w-16 items-center justify-center rounded border border-dashed border-line text-muted">?</div>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-serif text-lg font-bold text-white">{a.name}</h2>
                    <span className="font-bold text-white">
                      {a.owned}<span className="text-muted">/{a.total}</span>
                    </span>
                  </div>
                  <p className="text-sm text-muted">{a.description}</p>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-black/40" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <motion.div className="h-full rounded-full bg-gradient-to-r from-gold to-[#fff1b8]" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs text-muted">
                    <span>{pct} %</span>
                    <span>Récompense : 🪙 {a.rewardCoins}</span>
                  </div>
                </div>
              </button>
              {a.complete && !a.claimed && (
                <button onClick={() => claim(a)} className="btn-gold mt-3 w-full rounded-xl py-2">
                  Réclamer la récompense
                </button>
              )}
              {a.claimed && <p className="mt-2 text-center text-sm font-semibold text-uncommon">✔ Récompense obtenue</p>}
              {expanded === a.id && (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
                  {a.stampIds.map((id) => {
                    const s = byId.get(id);
                    if (!s) return null;
                    const count = owned.get(id);
                    return <TradingCard key={id} stamp={s} count={count} locked={!count} tilt={false} onClick={() => count && setOpen(s)} />;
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

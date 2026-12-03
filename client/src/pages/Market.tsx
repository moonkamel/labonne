import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { CollectionItem, Offer, Stamp } from '../lib/types';
import { RarityBadge } from '../components/RarityBadge';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle } from '../components/ui';
import { formatEur } from '../lib/rarity';

function MiniStamp({ stamp, onClick }: { stamp: Stamp; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <img src={stamp.imageUrl} alt={stamp.name} className={`h-20 max-w-full rounded object-contain glow-${stamp.rarity}`} />
      <span className="line-clamp-2 font-serif text-[11px] leading-tight">{stamp.name}</span>
      <span className="flex items-center gap-1">
        <RarityBadge rarity={stamp.rarity} />
        <span className="text-[10px] text-sepia">{formatEur(stamp.coteEur)}</span>
      </span>
    </button>
  );
}

export function MarketPage() {
  const { refresh } = useAuth();
  const market = useApi<{ offers: Offer[]; myOffers: Offer[] }>('/market');
  const col = useApi<{ items: CollectionItem[] }>('/collection');
  const cat = useApi<{ stamps: Stamp[] }>('/stamps');
  const [msg, setMsg] = useState<string | null>(null);
  const [inspect, setInspect] = useState<Stamp | null>(null);
  const [dupId, setDupId] = useState('');
  const [wantedId, setWantedId] = useState('');

  const duplicates = useMemo(
    () =>
      (col.data?.items ?? []).flatMap((i) =>
        i.copies.filter((c) => c.isDuplicate).slice(0, 1).map((c) => ({ userStampId: c.id, stamp: i.stamp, extra: i.duplicates })),
      ),
    [col.data],
  );
  const missing = useMemo(() => {
    const owned = new Set(col.data?.items.map((i) => i.stamp.id));
    return (cat.data?.stamps ?? []).filter((s) => !owned.has(s.id));
  }, [cat.data, col.data]);

  const reloadAll = () => {
    market.reload();
    col.reload();
    refresh();
  };

  async function accept(o: Offer) {
    try {
      const r = await api<{ received: Stamp }>(`/market/offers/${o.id}/accept`, { method: 'POST' });
      setMsg(`✅ Échange conclu : vous recevez « ${r.received.name} ».`);
      reloadAll();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function propose() {
    if (!dupId || !wantedId) return;
    try {
      const r = await api<{ status: string; by?: string; received?: Stamp }>('/market/offers', { method: 'POST', json: { userStampId: dupId, wantedStampId: wantedId } });
      setMsg(r.status === 'ACCEPTED' ? `🤝 ${r.by} accepte immédiatement ! Vous recevez « ${r.received!.name} ».` : '📬 Offre publiée sur le marché. Un autre joueur pourra l’accepter.');
      setDupId('');
      setWantedId('');
      reloadAll();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function cancel(o: Offer) {
    await api(`/market/offers/${o.id}`, { method: 'DELETE' });
    market.reload();
  }

  return (
    <div>
      <PageTitle title="Marché aux timbres" subtitle="Échangez vos doublons contre les timbres qui vous manquent." />
      {msg && <p className="mb-3 rounded-xl bg-white/80 p-3 text-sm font-semibold">{msg}</p>}

      <section className="mb-6 rounded-3xl bg-white/70 p-4">
        <h2 className="mb-2 font-serif text-lg font-bold">Proposer un échange</h2>
        {duplicates.length === 0 ? (
          <p className="text-sm text-sepia">Vous n’avez pas encore de doublon à proposer.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end">
            <label className="text-[11px] uppercase tracking-wide text-sepia">
              Je donne (doublon)
              <select value={dupId} onChange={(e) => setDupId(e.target.value)} className="mt-0.5 w-full rounded-lg border border-ink/15 bg-white px-2 py-2 text-sm normal-case text-ink">
                <option value="">Choisir…</option>
                {duplicates.map((d) => (
                  <option key={d.userStampId} value={d.userStampId}>
                    {d.stamp.name} ({formatEur(d.stamp.coteEur)}) ×{d.extra}
                  </option>
                ))}
              </select>
            </label>
            <span className="hidden pb-2 text-xl sm:block">⇄</span>
            <label className="text-[11px] uppercase tracking-wide text-sepia">
              Je veux (manquant)
              <select value={wantedId} onChange={(e) => setWantedId(e.target.value)} className="mt-0.5 w-full rounded-lg border border-ink/15 bg-white px-2 py-2 text-sm normal-case text-ink">
                <option value="">Choisir…</option>
                {missing.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatEur(s.coteEur)})
                  </option>
                ))}
              </select>
            </label>
            <button onClick={propose} disabled={!dupId || !wantedId} className="rounded-xl bg-stamp-red px-4 py-2 font-bold text-white disabled:opacity-40">
              Proposer
            </button>
          </div>
        )}
        <p className="mt-2 text-xs text-sepia">Les bots acceptent les échanges équitables (rareté et cote comparables).</p>
      </section>

      {market.data && market.data.myOffers.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 font-serif text-lg font-bold">Mes offres en attente</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {market.data.myOffers.map((o) => (
              <div key={o.id} className="flex items-center gap-2 rounded-2xl bg-white/60 p-3">
                <MiniStamp stamp={o.offeredStamp} onClick={() => setInspect(o.offeredStamp)} />
                <span className="text-xl">⇄</span>
                <MiniStamp stamp={o.wantedStamp} onClick={() => setInspect(o.wantedStamp)} />
                <button onClick={() => cancel(o)} className="text-xs text-stamp-red underline">
                  Annuler
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <h2 className="mb-2 font-serif text-lg font-bold">Offres des autres collectionneurs</h2>
      {market.loading && <Loading />}
      {market.error && <ErrorBox message={market.error} />}
      <div className="grid gap-3 sm:grid-cols-2">
        {market.data?.offers.map((o) => (
          <div key={o.id} className="rounded-2xl bg-white/75 p-3 shadow-sm">
            <p className="mb-2 text-xs text-sepia">
              {o.owner?.isBot ? '🤖' : '👤'} <strong>{o.owner?.username}</strong> propose :
            </p>
            <div className="flex items-start gap-2">
              <MiniStamp stamp={o.offeredStamp} onClick={() => setInspect(o.offeredStamp)} />
              <span className="pt-8 text-xl">⇄</span>
              <MiniStamp stamp={o.wantedStamp} onClick={() => setInspect(o.wantedStamp)} />
            </div>
            <button
              onClick={() => accept(o)}
              disabled={!o.canAccept}
              className="mt-3 w-full rounded-xl bg-ink py-2 text-sm font-bold text-paper disabled:opacity-35"
            >
              {o.canAccept ? (o.wouldBeNew ? 'Accepter (nouveau timbre !)' : 'Accepter') : 'Vous n’avez pas le timbre demandé'}
            </button>
          </div>
        ))}
      </div>
      <StampModal stamp={inspect} onClose={() => setInspect(null)} />
    </div>
  );
}

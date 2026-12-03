import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { CollectionResponse, Offer, Stamp } from '../lib/types';
import { TradingCard } from '../components/TradingCard';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, Notice, PageTitle } from '../components/ui';
import { formatEur } from '../lib/rarity';

function MiniStamp({ stamp, onClick }: { stamp: Stamp; onClick: () => void }) {
  return (
    <div className="min-w-0 flex-1">
      <TradingCard stamp={stamp} onClick={onClick} tilt={false} />
    </div>
  );
}

export function TradesPage() {
  const { refresh } = useAuth();
  const market = useApi<{ offers: Offer[]; myOffers: Offer[] }>('/market');
  const col = useApi<CollectionResponse>('/collection');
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
  const wished = useMemo(() => new Set(col.data?.wishlist ?? []), [col.data]);
  // Timbres manquants, ceux de la liste de souhaits en tête.
  const missing = useMemo(() => {
    const owned = new Set(col.data?.items.map((i) => i.stamp.id));
    return (cat.data?.stamps ?? []).filter((s) => !owned.has(s.id)).sort((a, b) => Number(wished.has(b.id)) - Number(wished.has(a.id)) || a.number - b.number);
  }, [cat.data, col.data, wished]);
  const offers = useMemo(
    () => [...(market.data?.offers ?? [])].sort((a, b) => Number(!!b.wished) - Number(!!a.wished) || Number(!!b.canAccept) - Number(!!a.canAccept)),
    [market.data],
  );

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
      <PageTitle title="Échanges" subtitle="Troquez vos doublons contre les timbres qui vous manquent, carte contre carte." />
      {msg && <Notice>{msg}</Notice>}

      <section className="panel mb-6 p-4">
        <h2 className="mb-2 font-serif text-lg font-bold text-white">Proposer un échange</h2>
        {duplicates.length === 0 ? (
          <p className="text-sm text-muted">Vous n’avez pas encore de doublon à proposer.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted">
              Je donne (doublon)
              <select value={dupId} onChange={(e) => setDupId(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-panel px-2 py-2 text-sm font-normal normal-case text-white">
                <option value="">Choisir…</option>
                {duplicates.map((d) => (
                  <option key={d.userStampId} value={d.userStampId}>
                    {d.stamp.name} ({formatEur(d.stamp.coteEur)}) ×{d.extra}
                  </option>
                ))}
              </select>
            </label>
            <span className="hidden pb-2 text-xl text-gold sm:block">⇄</span>
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted">
              Je veux (manquant)
              <select value={wantedId} onChange={(e) => setWantedId(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-panel px-2 py-2 text-sm font-normal normal-case text-white">
                <option value="">Choisir…</option>
                {missing.map((s) => (
                  <option key={s.id} value={s.id}>
                    {wished.has(s.id) ? '★ ' : ''}
                    {s.name} ({formatEur(s.coteEur)})
                  </option>
                ))}
              </select>
            </label>
            <button onClick={propose} disabled={!dupId || !wantedId} className="btn-gold rounded-xl px-4 py-2 disabled:opacity-40">
              Proposer
            </button>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">Les bots acceptent les échanges équitables (rareté et cote comparables). Ajoutez des timbres à votre liste de souhaits depuis la collection : les collectionneurs vous les proposeront en priorité.</p>
      </section>

      {market.data && market.data.myOffers.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 font-serif text-lg font-bold text-white">Mes offres en attente</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
            {market.data.myOffers.map((o) => (
              <div key={o.id} className="panel flex items-center gap-2 p-3">
                <MiniStamp stamp={o.offeredStamp} onClick={() => setInspect(o.offeredStamp)} />
                <span className="text-xl text-gold">⇄</span>
                <MiniStamp stamp={o.wantedStamp} onClick={() => setInspect(o.wantedStamp)} />
                <button onClick={() => cancel(o)} className="shrink-0 text-xs text-stamp-red underline">
                  Annuler
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <h2 className="mb-2 font-serif text-lg font-bold text-white">Offres des autres collectionneurs</h2>
      {market.loading && <Loading />}
      {market.error && <ErrorBox message={market.error} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
        {offers.map((o) => (
          <div key={o.id} className={`panel p-3 ${o.wished ? 'ring-2 ring-gold/70' : ''}`}>
            <p className="mb-2 flex items-center justify-between gap-2 text-xs text-muted">
              <span>
                {o.owner?.isBot ? '🤖' : '👤'} <strong className="text-white">{o.owner?.username}</strong> propose un échange
              </span>
              {o.wished && <span className="shrink-0 font-bold text-gold">★ Souhaité</span>}
            </p>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-uncommon">Vous recevez</p>
                <MiniStamp stamp={o.offeredStamp} onClick={() => setInspect(o.offeredStamp)} />
              </div>
              <span className="self-center text-2xl text-gold">⇄</span>
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-stamp-red">Vous donnez</p>
                <MiniStamp stamp={o.wantedStamp} onClick={() => setInspect(o.wantedStamp)} />
              </div>
            </div>
            <button
              onClick={() => accept(o)}
              disabled={!o.canAccept}
              className="btn-gold mt-3 w-full rounded-xl py-2 text-sm disabled:opacity-35"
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

import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { ActivityItem, BourseResponse, Listing, Sellable, Stamp } from '../lib/types';
import { formatInt } from '../lib/rarity';
import { TradingCard } from '../components/TradingCard';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, Notice, PageTitle, Segmented } from '../components/ui';

type Tab = 'acheter' | 'vendre' | 'journal';
type BuyFilter = 'all' | 'missing' | 'wished';

/** Écart d'un prix au prix de marché, présenté comme une étiquette de bourse. */
export function PriceDelta({ price, market }: { price: number; market: number }) {
  const pct = Math.round(((price - market) / market) * 100);
  if (Math.abs(pct) < 3) return <span className="text-[11px] text-muted">au prix du marché</span>;
  const good = pct < 0;
  return (
    <span className={`text-[11px] font-bold ${good ? 'text-uncommon' : 'text-stamp-red'}`}>
      {good ? '▼' : '▲'} {Math.abs(pct)} %{good && pct <= -10 ? ' · bonne affaire' : ''}
    </span>
  );
}

export const Coins = ({ n, className = '' }: { n: number; className?: string }) => <span className={`whitespace-nowrap font-bold text-gold ${className}`}>🪙 {formatInt(n)}</span>;

export function BoursePage() {
  const { user, refresh } = useAuth();
  const bourse = useApi<BourseResponse>('/bourse');
  const [tab, setTab] = useState<Tab>('acheter');
  const [filter, setFilter] = useState<BuyFilter>('all');
  const [msg, setMsg] = useState<string | null>(null);
  const [inspect, setInspect] = useState<Stamp | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const coins = user?.coins ?? 0;
  const listings = useMemo(() => {
    const all = bourse.data?.listings ?? [];
    const f = filter === 'missing' ? all.filter((l) => !l.owned) : filter === 'wished' ? all.filter((l) => l.wished) : all;
    return [...f].sort((a, b) => Number(!!b.wished) - Number(!!a.wished) || a.price / a.marketPrice - b.price / b.marketPrice);
  }, [bourse.data, filter]);

  async function run(key: string, fn: () => Promise<string>) {
    setBusy(key);
    try {
      setMsg(await fn());
    } catch (e) {
      setMsg(`⚠️ ${(e as Error).message}`);
    } finally {
      setBusy(null);
      bourse.reload();
      refresh();
    }
  }

  const buy = (l: Listing) =>
    run(l.id, async () => {
      await api(`/bourse/listings/${l.id}/buy`, { method: 'POST' });
      return `✅ « ${l.stamp.name} » rejoint votre collection pour 🪙 ${formatInt(l.price)}.`;
    });

  const counter = (s: Sellable) =>
    run(s.userStampId, async () => {
      const r = await api<{ price: number }>('/bourse/comptoir', { method: 'POST', json: { userStampId: s.userStampId } });
      return `💰 Doublon « ${s.stamp.name} » racheté par le comptoir : +🪙 ${formatInt(r.price)}.`;
    });

  const list = (s: Sellable, price: number) =>
    run(s.userStampId, async () => {
      const r = await api<{ status: string; buyer?: string; price: number }>('/bourse/listings', { method: 'POST', json: { userStampId: s.userStampId, price } });
      return r.status === 'SOLD'
        ? `🤝 ${r.buyer} achète aussitôt « ${s.stamp.name} » : +🪙 ${formatInt(r.price)}.`
        : `📌 « ${s.stamp.name} » est en vitrine à 🪙 ${formatInt(price)}. Les acheteurs passent régulièrement.`;
    });

  const unlist = (l: Listing) =>
    run(l.id, async () => {
      await api(`/bourse/listings/${l.id}`, { method: 'DELETE' });
      return `Annonce « ${l.stamp.name} » retirée.`;
    });

  const wishedCount = bourse.data?.listings.filter((l) => l.wished).length ?? 0;

  return (
    <div>
      <PageTitle title="La Bourse" subtitle="Achetez les timbres qui vous manquent, revendez vos doublons." />
      <div className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'acheter', label: 'Acheter' },
            { value: 'vendre', label: `Vendre${bourse.data ? ` (${bourse.data.sellable.length})` : ''}` },
            { value: 'journal', label: 'Journal' },
          ]}
        />
      </div>
      {msg && <Notice>{msg}</Notice>}
      {bourse.error && <ErrorBox message={bourse.error} />}
      {bourse.loading && !bourse.data && <Loading />}

      {tab === 'acheter' && bourse.data && (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ['all', `Toutes (${bourse.data.listings.length})`],
                ['missing', 'Il me manque'],
                ['wished', `★ Souhaités (${wishedCount})`],
              ] as const
            ).map(([v, label]) => (
              <button key={v} onClick={() => setFilter(v)} className={`rounded-full px-3 py-1 text-xs font-bold ${filter === v ? 'bg-gold text-ink' : 'chip text-muted'}`}>
                {label}
              </button>
            ))}
          </div>
          {listings.length === 0 && <p className="py-8 text-center text-muted">Aucune annonce ne correspond pour l’instant.</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 [&>*]:min-w-0">
            {listings.map((l) => (
              <div key={l.id} className={`panel flex flex-col gap-2 p-2 ${l.wished ? 'ring-2 ring-gold/70' : ''}`}>
                <TradingCard stamp={l.stamp} tilt={false} onClick={() => setInspect(l.stamp)} badge={!l.owned ? { label: l.wished ? '★ Souhaité' : 'Nouveau', tone: 'new' } : undefined} />
                <div className="px-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <Coins n={l.price} />
                    <PriceDelta price={l.price} market={l.marketPrice} />
                  </div>
                  <p className="truncate text-[11px] text-muted">
                    {l.seller?.isBot ? '🤖' : '👤'} {l.seller?.username}
                  </p>
                </div>
                <button onClick={() => buy(l)} disabled={coins < l.price || busy === l.id} className="btn-gold mt-auto rounded-xl py-1.5 text-sm disabled:opacity-35">
                  {coins < l.price ? 'Pièces insuffisantes' : 'Acheter'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'vendre' && bourse.data && (
        <>
          {bourse.data.myListings.length > 0 && (
            <section className="mb-6">
              <h2 className="mb-2 font-serif text-lg font-bold text-white">Mes annonces en vitrine</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 [&>*]:min-w-0">
                {bourse.data.myListings.map((l) => (
                  <div key={l.id} className="panel flex flex-col gap-2 p-2">
                    <TradingCard stamp={l.stamp} tilt={false} onClick={() => setInspect(l.stamp)} />
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 px-1">
                      <Coins n={l.price} />
                      <PriceDelta price={l.price} market={l.marketPrice} />
                    </div>
                    <button onClick={() => unlist(l)} disabled={busy === l.id} className="btn-dark rounded-xl py-1.5 text-sm">
                      Retirer
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          <h2 className="mb-1 font-serif text-lg font-bold text-white">Mes doublons</h2>
          <p className="mb-3 text-xs text-muted">
            Seuls les doublons se vendent : votre exemplaire original reste toujours dans le classeur. Le comptoir rachète tout de suite à 40 % du prix de marché ; en vitrine, un prix
            jusqu’à −10 % part immédiatement, au-delà de +30 % personne n’achète.
          </p>
          {bourse.data.sellable.length === 0 && <p className="py-8 text-center text-muted">Aucun doublon disponible. Ouvrez des boosters pour en obtenir !</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 [&>*]:min-w-0">
            {bourse.data.sellable.map((s) => (
              <SellCard key={s.userStampId} s={s} busy={busy === s.userStampId} onInspect={() => setInspect(s.stamp)} onCounter={() => counter(s)} onList={(p) => list(s, p)} />
            ))}
          </div>
        </>
      )}

      {tab === 'journal' && <Journal onInspect={setInspect} />}

      <StampModal stamp={inspect} onClose={() => setInspect(null)} />
    </div>
  );
}

function SellCard({ s, busy, onInspect, onCounter, onList }: { s: Sellable; busy: boolean; onInspect: () => void; onCounter: () => void; onList: (price: number) => void }) {
  const [price, setPrice] = useState(s.marketPrice);
  const [open, setOpen] = useState(false);
  return (
    <div className="panel flex flex-col gap-2 p-2">
      <TradingCard stamp={s.stamp} tilt={false} onClick={onInspect} />
      <p className="px-1 text-[11px] text-muted">
        Prix de marché <Coins n={s.marketPrice} />
      </p>
      {open ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <span className="text-gold">🪙</span>
            <input
              type="number"
              min={5}
              step={5}
              value={price}
              onChange={(e) => setPrice(Math.max(5, Number(e.target.value) || 5))}
              aria-label="Prix de vente"
              className="w-full min-w-0 rounded-lg border border-line bg-panel px-2 py-1 text-sm text-white"
            />
          </div>
          <PriceDelta price={price} market={s.marketPrice} />
          <div className="flex gap-1">
            <button onClick={() => setOpen(false)} className="btn-dark flex-1 rounded-xl py-1.5 text-xs">
              Annuler
            </button>
            <button onClick={() => onList(price)} disabled={busy} className="btn-gold flex-1 rounded-xl py-1.5 text-xs">
              Publier
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-auto flex flex-col gap-1">
          <button onClick={() => setOpen(true)} className="btn-gold rounded-xl py-1.5 text-sm">
            Mettre en vente
          </button>
          <button onClick={onCounter} disabled={busy} className="btn-dark rounded-xl py-1.5 text-xs">
            Comptoir : +🪙 {formatInt(s.counterPrice)}
          </button>
        </div>
      )}
    </div>
  );
}

const KIND: Record<ActivityItem['kind'], { icon: string; label: string }> = {
  BUY: { icon: '🛒', label: 'Achat' },
  SELL: { icon: '💰', label: 'Vente' },
  COUNTER: { icon: '🏦', label: 'Comptoir' },
  TRADE: { icon: '🔁', label: 'Échange' },
};

function Journal({ onInspect }: { onInspect: (s: Stamp) => void }) {
  const act = useApi<{ activity: ActivityItem[] }>('/activity');
  if (act.loading) return <Loading />;
  if (act.error) return <ErrorBox message={act.error} />;
  if (!act.data?.activity.length) return <p className="py-8 text-center text-muted">Aucune transaction pour l’instant.</p>;
  return (
    <ul className="panel divide-y divide-line">
      {act.data.activity.map((a) => (
        <li key={a.id} className="flex items-center gap-3 p-3">
          <span className="text-2xl">{KIND[a.kind].icon}</span>
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-white">
              <b>{KIND[a.kind].label}</b>{' '}
              {a.stamp && (
                <button className="text-left underline decoration-dotted" onClick={() => onInspect(a.stamp!)}>
                  {a.stamp.name}
                </button>
              )}
              {a.kind === 'TRADE' && a.otherStamp && <span className="text-muted"> contre {a.otherStamp.name}</span>}
            </p>
            <p className="text-[11px] text-muted">
              {a.counterparty ? `${a.kind === 'BUY' ? 'vendu par' : a.kind === 'TRADE' ? 'avec' : 'à'} ${a.counterparty} · ` : ''}
              {new Date(a.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
            </p>
          </div>
          {a.coins !== 0 && <span className={`shrink-0 text-sm font-bold ${a.coins > 0 ? 'text-uncommon' : 'text-stamp-red'}`}>{a.coins > 0 ? '+' : '−'}🪙 {formatInt(Math.abs(a.coins))}</span>}
        </li>
      ))}
    </ul>
  );
}

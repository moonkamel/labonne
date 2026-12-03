import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { ActivityItem, BourseResponse, Listing, Sellable, Stamp } from '../lib/types';
import { RARITY_GLOW, formatInt } from '../lib/rarity';
import { sfx } from '../lib/sfx';
import { TradingCard } from '../components/TradingCard';
import { StampModal } from '../components/StampModal';
import { Avatar, ErrorBox, Loading, PageTitle, PillTabs, Segmented, Toast, useToast, type ToastTone } from '../components/ui';
import { stampImgFallback } from '../lib/images';

type Tab = 'acheter' | 'vendre' | 'journal';
type BuyFilter = 'all' | 'missing' | 'wished' | 'deals';

const pctOf = (price: number, market: number) => Math.round(((price - market) / market) * 100);

/** Écart d'un prix au prix de marché, présenté comme une étiquette de bourse. */
export function PriceDelta({ price, market }: { price: number; market: number }) {
  const pct = pctOf(price, market);
  if (Math.abs(pct) < 3) return <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-muted">= marché</span>;
  const good = pct < 0;
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold ${good ? 'bg-uncommon/20 text-[#5dffb0]' : 'bg-stamp-red/20 text-[#ff8a80]'}`}
      style={good && pct <= -10 ? { boxShadow: '0 0 12px rgba(62,245,155,.45)' } : undefined}
    >
      {good ? '▼' : '▲'} {Math.abs(pct)} %
    </span>
  );
}

export const Coins = ({ n, className = '' }: { n: number; className?: string }) => <span className={`whitespace-nowrap font-black text-gold ${className}`}>🪙 {formatInt(n)}</span>;

export function BoursePage() {
  const { user, refresh } = useAuth();
  const bourse = useApi<BourseResponse>('/bourse');
  const [tab, setTab] = useState<Tab>('acheter');
  const [filter, setFilter] = useState<BuyFilter>('all');
  const [inspect, setInspect] = useState<Stamp | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sold, setSold] = useState<string | null>(null);
  const { toast, show, clear } = useToast();

  const coins = user?.coins ?? 0;
  const all = bourse.data?.listings ?? [];
  const listings = useMemo(() => {
    const f =
      filter === 'missing' ? all.filter((l) => !l.owned) : filter === 'wished' ? all.filter((l) => l.wished) : filter === 'deals' ? all.filter((l) => pctOf(l.price, l.marketPrice) <= -5) : all;
    return [...f].sort((a, b) => Number(!!b.wished) - Number(!!a.wished) || a.price / a.marketPrice - b.price / b.marketPrice);
  }, [all, filter]);

  async function run(key: string, fn: () => Promise<{ text: ReactNode; tone: ToastTone }>) {
    setBusy(key);
    try {
      const r = await fn();
      show(r.text, r.tone);
      sfx.reveal(r.tone === 'coins' ? 2 : 1);
    } catch (e) {
      show((e as Error).message, 'error');
    } finally {
      setBusy(null);
      bourse.reload();
      refresh();
    }
  }

  const buy = (l: Listing) =>
    run(l.id, async () => {
      await api(`/bourse/listings/${l.id}/buy`, { method: 'POST' });
      setSold(l.id);
      return { text: <>« {l.stamp.name} » rejoint ta collection pour <Coins n={l.price} />.</>, tone: 'success' };
    });

  const counter = (s: Sellable) =>
    run(s.userStampId, async () => {
      const r = await api<{ price: number }>('/bourse/comptoir', { method: 'POST', json: { userStampId: s.userStampId } });
      return { text: <>Doublon racheté par le comptoir : <b className="text-gold">+🪙 {formatInt(r.price)}</b></>, tone: 'coins' };
    });

  const list = (s: Sellable, price: number) =>
    run(s.userStampId, async () => {
      const r = await api<{ status: string; buyer?: string; price: number }>('/bourse/listings', { method: 'POST', json: { userStampId: s.userStampId, price } });
      return r.status === 'SOLD'
        ? ({ text: <>{r.buyer} achète aussitôt « {s.stamp.name} » : <b className="text-gold">+🪙 {formatInt(r.price)}</b></>, tone: 'coins' })
        : ({ text: <>« {s.stamp.name} » est en vitrine à <Coins n={price} />. Les acheteurs passent régulièrement.</>, tone: 'info' });
    });

  const unlist = (l: Listing) =>
    run(l.id, async () => {
      await api(`/bourse/listings/${l.id}`, { method: 'DELETE' });
      return { text: `Annonce « ${l.stamp.name} » retirée.`, tone: 'info' };
    });

  const wishedCount = all.filter((l) => l.wished).length;
  const dealsCount = all.filter((l) => pctOf(l.price, l.marketPrice) <= -5).length;

  return (
    <div>
      <Toast toast={toast} onDone={clear} />
      <PageTitle title="La Bourse" subtitle="Achète les timbres qui te manquent, revends tes doublons." />

      {all.length > 0 && <Ticker listings={all} />}

      <div className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'acheter', label: 'Acheter' },
            { value: 'vendre', label: `Vendre${bourse.data ? ` · ${bourse.data.sellable.length}` : ''}` },
            { value: 'journal', label: 'Journal' },
          ]}
        />
      </div>
      {bourse.error && <ErrorBox message={bourse.error} />}
      {bourse.loading && !bourse.data && <Loading />}

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
          {tab === 'acheter' && bourse.data && (
            <>
              <PillTabs
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'Toutes', count: all.length },
                  { value: 'deals', label: '🔥 Bonnes affaires', count: dealsCount },
                  { value: 'missing', label: 'Il me manque', count: all.filter((l) => !l.owned).length },
                  { value: 'wished', label: '★ Souhaits', count: wishedCount },
                ]}
              />
              {listings.length === 0 && <Empty icon="🕵️" text="Aucune annonce ne correspond pour l’instant. Les vendeurs passent régulièrement !" />}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 [&>*]:min-w-0">
                <AnimatePresence>
                  {listings.map((l, i) => (
                    <ListingCard key={l.id} l={l} i={i} coins={coins} busy={busy === l.id} sold={sold === l.id} onBuy={() => buy(l)} onInspect={() => setInspect(l.stamp)} />
                  ))}
                </AnimatePresence>
              </div>
            </>
          )}

          {tab === 'vendre' && bourse.data && (
            <>
              {bourse.data.myListings.length > 0 && (
                <section className="mb-6">
                  <SectionTitle icon="📌" title="Mes annonces en vitrine" />
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 [&>*]:min-w-0">
                    {bourse.data.myListings.map((l) => (
                      <div key={l.id} className="panel flex flex-col gap-2 p-2">
                        <div className="relative">
                          <TradingCard stamp={l.stamp} tilt={false} onClick={() => setInspect(l.stamp)} />
                          <motion.span animate={{ opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 1.8 }} className="absolute -right-1 -top-1 z-10 rounded-full bg-neon-cyan px-2 py-0.5 text-[9px] font-black uppercase text-ink shadow">
                            En vente
                          </motion.span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 px-1">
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
              <SectionTitle icon="🃏" title="Mes doublons" />
              <p className="mb-3 text-xs text-muted">
                Seuls les doublons se vendent : ton exemplaire original reste toujours dans le classeur. Le comptoir rachète tout de suite à 40 % du prix de marché ; en vitrine, règle ton prix avec le curseur.
              </p>
              {bourse.data.sellable.length === 0 && <Empty icon="📦" text="Aucun doublon disponible. Ouvre des boosters pour en obtenir !" />}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 [&>*]:min-w-0">
                {bourse.data.sellable.map((s) => (
                  <SellCard key={s.userStampId} s={s} busy={busy === s.userStampId} onInspect={() => setInspect(s.stamp)} onCounter={() => counter(s)} onList={(p) => list(s, p)} />
                ))}
              </div>
            </>
          )}

          {tab === 'journal' && <Journal onInspect={setInspect} />}
        </motion.div>
      </AnimatePresence>

      <StampModal stamp={inspect} onClose={() => setInspect(null)} />
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: string; title: string }) {
  return (
    <h2 className="mb-2 flex items-center gap-2 font-serif text-lg font-bold text-white">
      <span>{icon}</span> {title}
    </h2>
  );
}

function Empty({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <motion.span animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 2 }} className="text-5xl">
        {icon}
      </motion.span>
      <p className="mt-3 max-w-xs text-sm text-muted">{text}</p>
    </div>
  );
}

/** Bandeau défilant des cotations, façon écran de bourse. */
function Ticker({ listings }: { listings: Listing[] }) {
  const items = listings.slice(0, 14);
  const row = (k: string) =>
    items.map((l) => {
      const pct = pctOf(l.price, l.marketPrice);
      return (
        <span key={k + l.id} className="flex shrink-0 items-center gap-1.5 px-4 text-xs">
          <span className="h-2 w-2 rounded-full" style={{ background: RARITY_GLOW[l.stamp.rarity], boxShadow: `0 0 6px ${RARITY_GLOW[l.stamp.rarity]}` }} />
          <span className="max-w-[160px] truncate font-bold text-white">{l.stamp.name}</span>
          <span className="font-black text-gold">{formatInt(l.price)}</span>
          <span className={`font-extrabold ${pct <= -3 ? 'text-[#5dffb0]' : pct >= 3 ? 'text-[#ff8a80]' : 'text-muted'}`}>
            {pct <= -3 ? '▼' : pct >= 3 ? '▲' : '•'} {Math.abs(pct)}%
          </span>
        </span>
      );
    });
  return (
    <div className="panel relative mb-4 overflow-hidden rounded-2xl py-2" aria-hidden>
      <div className="absolute left-0 top-0 z-10 flex h-full items-center bg-[#1a1238] pl-3 pr-2 after:absolute after:left-full after:top-0 after:h-full after:w-8 after:bg-gradient-to-r after:from-[#1a1238] after:to-transparent">
        <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-neon-pink">
          <motion.span animate={{ opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} className="h-2 w-2 rounded-full bg-neon-pink" />
          Live
        </span>
      </div>
      <div className="ticker flex w-max">
        {row('a')}
        {row('b')}
      </div>
    </div>
  );
}

function ListingCard({ l, i, coins, busy, sold, onBuy, onInspect }: { l: Listing; i: number; coins: number; busy: boolean; sold: boolean; onBuy: () => void; onInspect: () => void }) {
  const pct = pctOf(l.price, l.marketPrice);
  const deal = pct <= -10;
  const afford = coins >= l.price;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={sold ? { opacity: 0, scale: 1.15, y: -60, rotate: 6, transition: { duration: 0.45 } } : { opacity: 0, scale: 0.9 }}
      transition={{ delay: Math.min(i, 12) * 0.03 }}
      className={`panel relative flex flex-col gap-2 p-2 ${l.wished ? 'ring-2 ring-gold/70' : ''}`}
    >
      {deal && (
        <motion.span
          animate={{ rotate: [-4, 4, -4] }}
          transition={{ repeat: Infinity, duration: 1.6 }}
          className="absolute -left-1.5 -top-2 z-20 rounded-full bg-gradient-to-r from-[#ff7a18] to-neon-pink px-2 py-0.5 text-[10px] font-black uppercase text-white shadow-[0_0_14px_rgba(255,61,154,.6)]"
        >
          🔥 Affaire
        </motion.span>
      )}
      <TradingCard stamp={l.stamp} tilt={false} onClick={onInspect} badge={!l.owned ? { label: l.wished ? '★ Souhaité' : 'Nouveau', tone: 'new' } : undefined} />
      <div className="flex flex-wrap items-center justify-between gap-1 px-1">
        <Coins n={l.price} className="text-base" />
        <PriceDelta price={l.price} market={l.marketPrice} />
      </div>
      <div className="flex items-center gap-1.5 px-1">
        <Avatar name={l.seller?.username ?? '?'} bot={l.seller?.isBot} size={20} />
        <span className="truncate text-[11px] text-muted">{l.seller?.username}</span>
      </div>
      <button onClick={onBuy} disabled={!afford || busy} className={`mt-auto rounded-xl py-2 text-sm disabled:opacity-35 ${afford ? 'btn-neon' : 'btn-dark'}`}>
        {busy ? '…' : afford ? 'Acheter' : 'Pièces insuffisantes'}
      </button>
    </motion.div>
  );
}

/** Zones du curseur de prix (mêmes seuils que les acheteurs simulés côté serveur). */
function saleZone(ratio: number) {
  if (ratio <= 0.9) return { label: '⚡ Vente immédiate', color: '#3ef59b' };
  if (ratio <= 1.1) return { label: '👍 Vente probable', color: '#2de2e6' };
  if (ratio <= 1.3) return { label: '⏳ Vente incertaine', color: '#ffc83d' };
  return { label: '🚫 Trop cher : personne n’achète', color: '#ff5f6d' };
}

function SellCard({ s, busy, onInspect, onCounter, onList }: { s: Sellable; busy: boolean; onInspect: () => void; onCounter: () => void; onList: (price: number) => void }) {
  const [price, setPrice] = useState(s.marketPrice);
  const [open, setOpen] = useState(false);
  const min = Math.max(5, Math.round((s.marketPrice * 0.5) / 5) * 5);
  const max = Math.round((s.marketPrice * 1.6) / 5) * 5;
  const zone = saleZone(price / s.marketPrice);
  const pos = ((price - min) / (max - min)) * 100;
  return (
    <motion.div layout className="panel flex flex-col gap-2 p-2">
      <TradingCard stamp={s.stamp} tilt={false} onClick={onInspect} />
      <p className="flex items-center justify-between px-1 text-[11px] text-muted">
        Marché <Coins n={s.marketPrice} />
      </p>
      <AnimatePresence mode="wait" initial={false}>
        {open ? (
          <motion.div key="form" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-2 overflow-hidden px-1">
            <div className="flex items-center justify-between">
              <motion.span key={price} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="font-serif text-lg font-black text-gold">
                🪙 {formatInt(price)}
              </motion.span>
              <PriceDelta price={price} market={s.marketPrice} />
            </div>
            <input
              type="range"
              min={min}
              max={max}
              step={5}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              aria-label="Prix de vente"
              className="price-range w-full"
              style={{ ['--pos' as string]: `${pos}%`, ['--zone' as string]: zone.color }}
            />
            <p className="text-[11px] font-bold" style={{ color: zone.color }}>
              {zone.label}
            </p>
            <div className="flex gap-1">
              <button onClick={() => setOpen(false)} className="btn-dark flex-1 rounded-xl py-1.5 text-xs">
                Annuler
              </button>
              <button onClick={() => onList(price)} disabled={busy} className="btn-gold flex-1 rounded-xl py-1.5 text-xs">
                Publier
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-auto flex flex-col gap-1">
            <button onClick={() => setOpen(true)} className="btn-neon rounded-xl py-1.5 text-sm">
              Mettre en vente
            </button>
            <button onClick={onCounter} disabled={busy} className="btn-dark rounded-xl py-1.5 text-xs">
              🏦 Comptoir : +🪙 {formatInt(s.counterPrice)}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const KIND: Record<ActivityItem['kind'], { icon: string; label: string; color: string }> = {
  BUY: { icon: '🛒', label: 'Achat', color: '#3ba6ff' },
  SELL: { icon: '💰', label: 'Vente', color: '#3ef59b' },
  COUNTER: { icon: '🏦', label: 'Comptoir', color: '#ffc83d' },
  TRADE: { icon: '🔁', label: 'Échange', color: '#c15cff' },
};

function Journal({ onInspect }: { onInspect: (s: Stamp) => void }) {
  const act = useApi<{ activity: ActivityItem[] }>('/activity');
  if (act.loading) return <Loading />;
  if (act.error) return <ErrorBox message={act.error} />;
  if (!act.data?.activity.length) return <Empty icon="📒" text="Aucune transaction pour l’instant." />;
  const balance = act.data.activity.reduce((n, a) => n + a.coins, 0);
  return (
    <div>
      <div className="panel mb-4 flex items-center justify-between p-4">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">Bilan des {act.data.activity.length} dernières opérations</span>
        <span className={`font-serif text-xl font-black ${balance >= 0 ? 'text-[#5dffb0]' : 'text-[#ff8a80]'}`}>
          {balance >= 0 ? '+' : '−'}🪙 {formatInt(Math.abs(balance))}
        </span>
      </div>
      <ol className="relative space-y-2 pl-6 before:absolute before:bottom-2 before:left-[11px] before:top-2 before:w-0.5 before:bg-gradient-to-b before:from-neon-pink before:via-neon-violet before:to-transparent">
        {act.data.activity.map((a, i) => (
          <motion.li key={a.id} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 15) * 0.04 }} className="relative">
            <span className="absolute -left-6 top-3 grid h-6 w-6 place-items-center rounded-full text-xs" style={{ background: `${KIND[a.kind].color}33`, boxShadow: `0 0 0 2px ${KIND[a.kind].color}` }}>
              {KIND[a.kind].icon}
            </span>
            <div className="panel flex items-center gap-3 rounded-2xl p-3">
              {a.stamp && (
                <button onClick={() => onInspect(a.stamp!)} className="h-12 w-9 shrink-0 overflow-hidden rounded-md border-2 bg-[#120c2c]" style={{ borderColor: RARITY_GLOW[a.stamp.rarity] }}>
                  <img src={a.stamp.imageUrl} onError={stampImgFallback(a.stamp.slug)} alt="" className="h-full w-full object-contain" />
                </button>
              )}
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate text-white">
                  <b style={{ color: KIND[a.kind].color }}>{KIND[a.kind].label}</b> {a.stamp?.name}
                  {a.kind === 'TRADE' && a.otherStamp && <span className="text-muted"> ⇄ {a.otherStamp.name}</span>}
                </p>
                <p className="text-[11px] text-muted">
                  {a.counterparty ? `${a.kind === 'BUY' ? 'vendu par' : a.kind === 'TRADE' ? 'avec' : 'à'} ${a.counterparty} · ` : ''}
                  {new Date(a.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                </p>
              </div>
              {a.coins !== 0 && <span className={`shrink-0 text-sm font-black ${a.coins > 0 ? 'text-[#5dffb0]' : 'text-[#ff8a80]'}`}>{a.coins > 0 ? '+' : '−'}🪙 {formatInt(Math.abs(a.coins))}</span>}
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

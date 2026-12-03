import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { CollectionResponse, Offer, Stamp } from '../lib/types';
import { RARITY_GLOW, RARITY_META, formatEur } from '../lib/rarity';
import { sfx } from '../lib/sfx';
import { TradingCard } from '../components/TradingCard';
import { StampModal } from '../components/StampModal';
import { Burst } from '../components/Fx';
import { Avatar, ErrorBox, Loading, PageTitle, PillTabs, Toast, useToast } from '../components/ui';
import { stampImgFallback } from '../lib/images';
import { useStamps } from '../lib/useStamps';

/** Même règle que les collectionneurs simulés côté serveur (services/market.ts). */
function looksFair(give: Stamp, want: Stamp) {
  return RARITY_META[want.rarity].rank <= RARITY_META[give.rarity].rank && want.coteEur <= give.coteEur * 1.5 + 5;
}

type Pick = { userStampId?: string; stamp: Stamp; extra?: number };
type OfferFilter = 'all' | 'wished' | 'possible';

export function TradesPage() {
  const { refresh } = useAuth();
  const market = useApi<{ offers: Offer[]; myOffers: Offer[] }>('/market');
  const col = useApi<CollectionResponse>('/collection');
  const { toast, show, clear } = useToast();
  const [inspect, setInspect] = useState<Stamp | null>(null);
  const [give, setGive] = useState<Pick | null>(null);
  const [want, setWant] = useState<Pick | null>(null);
  const [picker, setPicker] = useState<'give' | 'want' | null>(null);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [filter, setFilter] = useState<OfferFilter>('all');

  const duplicates = useMemo<Pick[]>(
    () => (col.data?.items ?? []).flatMap((i) => i.copies.filter((c) => c.isDuplicate).slice(0, 1).map((c) => ({ userStampId: c.id, stamp: i.stamp, extra: i.duplicates }))),
    [col.data],
  );
  const wished = useMemo(() => new Set(col.data?.wishlist ?? []), [col.data]);
  const allOffers = market.data?.offers ?? [];
  const offers = useMemo(() => {
    const f = filter === 'wished' ? allOffers.filter((o) => o.wished) : filter === 'possible' ? allOffers.filter((o) => o.canAccept) : allOffers;
    return [...f].sort((a, b) => Number(!!b.wished) - Number(!!a.wished) || Number(!!b.canAccept) - Number(!!a.canAccept));
  }, [allOffers, filter]);

  const reloadAll = () => {
    market.reload();
    col.reload();
    refresh();
  };

  async function accept(o: Offer) {
    try {
      const r = await api<{ received: Stamp }>(`/market/offers/${o.id}/accept`, { method: 'POST' });
      setSwapping(o.id);
      sfx.tear();
      window.setTimeout(() => sfx.reveal(RARITY_META[r.received.rarity].rank), 450);
      show(<>Échange conclu : tu reçois « {r.received.name} ».</>, 'success');
      window.setTimeout(() => {
        setSwapping(null);
        reloadAll();
      }, 1300);
    } catch (e) {
      show((e as Error).message, 'error');
    }
  }

  async function propose() {
    if (!give?.userStampId || !want) return;
    try {
      const r = await api<{ status: string; by?: string; received?: Stamp }>('/market/offers', { method: 'POST', json: { userStampId: give.userStampId, wantedStampId: want.stamp.id } });
      if (r.status === 'ACCEPTED') {
        setSwapping('builder');
        sfx.tear();
        window.setTimeout(() => sfx.reveal(RARITY_META[r.received!.rarity].rank), 450);
        show(<>{r.by} accepte tout de suite ! Tu reçois « {r.received!.name} ».</>, 'success');
        window.setTimeout(() => {
          setSwapping(null);
          setGive(null);
          setWant(null);
          reloadAll();
        }, 1300);
      } else {
        show('Offre publiée. Un autre collectionneur pourra l’accepter.', 'info');
        setGive(null);
        setWant(null);
        reloadAll();
      }
    } catch (e) {
      show((e as Error).message, 'error');
    }
  }

  async function cancel(o: Offer) {
    await api(`/market/offers/${o.id}`, { method: 'DELETE' });
    market.reload();
  }

  const fair = give && want ? looksFair(give.stamp, want.stamp) : null;

  return (
    <div>
      <Toast toast={toast} onDone={clear} />
      <PageTitle title="Échanges" subtitle="Troque tes doublons contre les timbres qui te manquent, carte contre carte." />

      {/* ───── Constructeur d'échange ───── */}
      <section className="panel relative mb-6 overflow-hidden p-4">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-neon-cyan/20 blur-3xl" />
        <h2 className="relative mb-3 font-serif text-lg font-bold text-white">Proposer un échange</h2>
        {duplicates.length === 0 && !col.loading ? (
          <p className="text-sm text-muted">Tu n’as pas encore de doublon à proposer. Ouvre des boosters !</p>
        ) : (
          <>
            <div className="relative mx-auto grid max-w-md grid-cols-[1fr_auto_1fr] items-center gap-3">
              <Slot label="Je donne" tone="#ff5f6d" pick={give} onClick={() => setPicker('give')} swapTo={swapping === 'builder' ? 1 : 0} />
              <SwapOrb active={!!(give && want)} spinning={swapping === 'builder'} />
              <Slot label="Je veux" tone="#3ef59b" pick={want} onClick={() => setPicker('want')} swapTo={swapping === 'builder' ? -1 : 0} />
              {swapping === 'builder' && <Burst color="#2de2e6" count={28} power={1.1} seed={5} />}
            </div>
            <AnimatePresence>
              {fair !== null && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`mx-auto mt-3 max-w-md rounded-xl px-3 py-2 text-center text-xs font-bold ${fair ? 'bg-uncommon/15 text-[#5dffb0]' : 'bg-gold/10 text-gold'}`}
                >
                  {fair ? '✅ Échange équitable : un collectionneur risque d’accepter tout de suite.' : '⚖️ Déséquilibré : ton offre restera en attente d’un preneur.'}
                </motion.p>
              )}
            </AnimatePresence>
            <div className="mt-3 flex justify-center">
              <button onClick={propose} disabled={!give || !want || !!swapping} className="btn-neon rounded-full px-8 py-2.5 disabled:opacity-40">
                Proposer l’échange
              </button>
            </div>
          </>
        )}
        <p className="relative mt-3 text-center text-[11px] text-muted">Astuce : ajoute des timbres à ta liste de souhaits depuis la collection, les collectionneurs te les proposeront en priorité.</p>
      </section>

      {/* ───── Mes offres ───── */}
      {market.data && market.data.myOffers.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 font-serif text-lg font-bold text-white">Mes offres en attente</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {market.data.myOffers.map((o) => (
              <motion.div key={o.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="panel flex items-center gap-3 rounded-2xl p-2.5">
                <Thumb stamp={o.offeredStamp} onClick={() => setInspect(o.offeredStamp)} />
                <motion.span animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.4 }} className="text-lg text-neon-cyan">
                  ⇄
                </motion.span>
                <Thumb stamp={o.wantedStamp} onClick={() => setInspect(o.wantedStamp)} />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="truncate font-bold text-white">{o.wantedStamp.name}</p>
                  <p className="flex items-center gap-1.5 text-muted">
                    <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} className="h-1.5 w-1.5 rounded-full bg-gold" />
                    En attente
                  </p>
                </div>
                <button onClick={() => cancel(o)} className="chip shrink-0 rounded-full px-3 py-1 text-xs font-bold text-[#ff8a80]">
                  Annuler
                </button>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* ───── Offres des autres ───── */}
      <h2 className="mb-2 font-serif text-lg font-bold text-white">Offres des collectionneurs</h2>
      <PillTabs
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Toutes', count: allOffers.length },
          { value: 'possible', label: '✓ Possibles', count: allOffers.filter((o) => o.canAccept).length },
          { value: 'wished', label: '★ Souhaits', count: allOffers.filter((o) => o.wished).length },
        ]}
      />
      {market.loading && <Loading />}
      {market.error && <ErrorBox message={market.error} />}
      {market.data && offers.length === 0 && <p className="py-8 text-center text-sm text-muted">Aucune offre ici pour l’instant.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
        {offers.map((o, i) => {
          const sw = swapping === o.id;
          return (
            <motion.div
              key={o.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 10) * 0.05 }}
              className={`panel relative p-3 ${o.wished ? 'ring-2 ring-gold/70' : ''}`}
            >
              <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar name={o.owner?.username ?? '?'} bot={o.owner?.isBot} size={24} />
                  <strong className="truncate text-white">{o.owner?.username}</strong>
                </span>
                {o.wished && <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 font-bold text-gold">★ Souhaité</span>}
              </div>
              <div className="relative flex items-center gap-2">
                <motion.div className="min-w-0 flex-1" animate={sw ? { x: '112%', rotate: 8, scale: 0.9 } : { x: 0, rotate: 0, scale: 1 }} transition={{ duration: 0.6, ease: 'easeInOut' }}>
                  <p className="mb-1 text-center text-[10px] font-black uppercase tracking-wider text-[#5dffb0]">Tu reçois</p>
                  <TradingCard stamp={o.offeredStamp} onClick={() => setInspect(o.offeredStamp)} tilt={false} />
                </motion.div>
                <SwapOrb active={!!o.canAccept} spinning={sw} small />
                <motion.div className="min-w-0 flex-1" animate={sw ? { x: '-112%', rotate: -8, scale: 0.9 } : { x: 0, rotate: 0, scale: 1 }} transition={{ duration: 0.6, ease: 'easeInOut' }}>
                  <p className="mb-1 text-center text-[10px] font-black uppercase tracking-wider text-[#ff8a80]">Tu donnes</p>
                  <TradingCard stamp={o.wantedStamp} onClick={() => setInspect(o.wantedStamp)} tilt={false} />
                </motion.div>
                {sw && <Burst color={RARITY_GLOW[o.offeredStamp.rarity]} count={30} power={1} seed={i + 3} />}
              </div>
              <button onClick={() => accept(o)} disabled={!o.canAccept || !!swapping} className={`mt-3 w-full rounded-xl py-2 text-sm disabled:opacity-35 ${o.canAccept ? 'btn-neon' : 'btn-dark'}`}>
                {o.canAccept ? (o.wouldBeNew ? '✨ Accepter · nouveau timbre !' : 'Accepter') : 'Tu n’as pas le timbre demandé'}
              </button>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {picker && (
          <PickerSheet
            title={picker === 'give' ? 'Choisis un doublon à donner' : 'Choisis le timbre que tu veux'}
            items={picker === 'give' ? duplicates : undefined}
            wished={wished}
            onPick={(p) => {
              (picker === 'give' ? setGive : setWant)(p);
              setPicker(null);
              sfx.next();
            }}
            onClose={() => setPicker(null)}
          />
        )}
      </AnimatePresence>
      <StampModal stamp={inspect} onClose={() => setInspect(null)} />
    </div>
  );
}

function Thumb({ stamp, onClick }: { stamp: Stamp; onClick: () => void }) {
  return (
    <button onClick={onClick} className="h-14 w-10 shrink-0 overflow-hidden rounded-md border-2 bg-[#120c2c] p-0.5" style={{ borderColor: RARITY_GLOW[stamp.rarity], boxShadow: `0 0 8px ${RARITY_GLOW[stamp.rarity]}66` }}>
      <img src={stamp.imageUrl} onError={stampImgFallback(stamp.slug)} alt={stamp.name} className="h-full w-full object-contain" />
    </button>
  );
}

/** Orbe centrale « ⇄ » qui tourne pendant un échange. */
function SwapOrb({ active, spinning, small }: { active: boolean; spinning: boolean; small?: boolean }) {
  return (
    <motion.span
      className={`relative z-10 grid shrink-0 place-items-center rounded-full font-black text-white ${small ? 'h-9 w-9 text-base' : 'h-12 w-12 text-xl'}`}
      style={{
        background: active ? 'linear-gradient(135deg, #ff3d9a, #8b5cff, #2de2e6)' : 'rgba(255,255,255,.08)',
        boxShadow: active ? '0 0 20px rgba(139,92,255,.7)' : 'none',
      }}
      animate={spinning ? { rotate: 360, scale: [1, 1.4, 1] } : active ? { scale: [1, 1.08, 1] } : {}}
      transition={spinning ? { duration: 0.7 } : { repeat: Infinity, duration: 1.6 }}
    >
      ⇄
    </motion.span>
  );
}

function Slot({ label, tone, pick, onClick, swapTo }: { label: string; tone: string; pick: Pick | null; onClick: () => void; swapTo: number }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-center text-[10px] font-black uppercase tracking-wider" style={{ color: tone }}>
        {label}
      </p>
      <motion.div animate={swapTo ? { x: `${swapTo * 118}%`, rotate: swapTo * 8 } : { x: 0, rotate: 0 }} transition={{ duration: 0.6, ease: 'easeInOut' }}>
        <AnimatePresence mode="wait">
          {pick ? (
            <motion.div key={pick.stamp.id} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} exit={{ rotateY: -90, opacity: 0 }} transition={{ duration: 0.3 }}>
              <TradingCard stamp={pick.stamp} onClick={onClick} tilt={false} count={pick.extra ? pick.extra + 1 : undefined} />
            </motion.div>
          ) : (
            <motion.button
              key="empty"
              onClick={onClick}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              className="grid aspect-[5/7] w-full place-items-center rounded-[14px] border-2 border-dashed text-center"
              style={{ borderColor: `${tone}88`, background: `${tone}0d` }}
            >
              <span>
                <motion.span animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} className="block text-3xl" style={{ color: tone }}>
                  +
                </motion.span>
                <span className="mt-1 block text-[11px] font-bold text-muted">Choisir</span>
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

/**
 * Tiroir du bas : grille de cartes à choisir, avec recherche. Sans `items`, il cherche
 * dans tout le catalogue côté serveur (timbres manquants), souhaits d'abord.
 */
function PickerSheet({ title, items, wished, onPick, onClose }: { title: string; items?: Pick[]; wished: Set<string>; onPick: (p: Pick) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(48);
  const [onlyWished, setOnlyWished] = useState(wished.size > 0);
  const remote = useStamps(items ? null : { q: q.trim() || undefined, owned: '0', wished: onlyWished && !q.trim() ? '1' : undefined, sort: 'number', limit: 48 });
  const local = useMemo(() => {
    if (!items) return [];
    const n = q.trim().toLowerCase();
    return n ? items.filter((p) => `${p.stamp.name} ${p.stamp.country} ${p.stamp.year}`.toLowerCase().includes(n)) : items;
  }, [items, q]);
  const shown: Pick[] = items ? local.slice(0, limit) : remote.stamps.map((stamp) => ({ stamp }));
  const more = items ? local.length - limit : remote.total - remote.stamps.length;
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        role="dialog"
        aria-label={title}
        className="panel flex max-h-[80vh] w-full max-w-2xl flex-col rounded-b-none !bg-[#140e30]/95 p-4 sm:rounded-b-[22px]"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 26, stiffness: 260 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20 sm:hidden" />
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-serif text-base font-bold text-white">{title}</h3>
          <button onClick={onClose} className="chip rounded-full px-3 py-1 text-xs font-bold text-muted" aria-label="Fermer">
            ✕
          </button>
        </div>
        <input
          type="search"
          autoFocus
          placeholder="Rechercher…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="mb-3 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-muted focus:border-neon-pink"
        />
        {!items && !q.trim() && wished.size > 0 && (
          <div className="mb-3 flex gap-1.5 text-xs font-bold">
            {([[true, '★ Mes souhaits'], [false, 'Tous les manquants']] as const).map(([v, label]) => (
              <button key={label} onClick={() => setOnlyWished(v)} className={`rounded-full px-3 py-1 ${onlyWished === v ? 'bg-gold text-ink' : 'chip text-muted'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="no-scrollbar grid flex-1 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
          {shown.map((p, i) => (
            <motion.button
              key={p.userStampId ?? p.stamp.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: Math.min(i, 20) * 0.015 }}
              onClick={() => onPick(p)}
              className="relative flex flex-col items-center gap-1 rounded-xl border-2 bg-black/25 p-1.5 text-left"
              style={{ borderColor: `${RARITY_GLOW[p.stamp.rarity]}88` }}
            >
              {wished.has(p.stamp.id) && <span className="absolute right-1 top-1 text-xs text-gold">★</span>}
              {p.extra ? <span className="absolute left-1 top-1 rounded-full bg-black/70 px-1.5 text-[9px] font-bold text-white">×{p.extra}</span> : null}
              <img src={p.stamp.imageUrl} onError={stampImgFallback(p.stamp.slug)} alt="" loading="lazy" className="h-16 w-full object-contain" />
              <span className="line-clamp-2 w-full text-center text-[10px] font-bold leading-tight text-white">{p.stamp.name}</span>
              <span className="text-[9px] font-bold" style={{ color: RARITY_GLOW[p.stamp.rarity] }}>
                {RARITY_META[p.stamp.rarity].label} · {formatEur(p.stamp.coteEur)}
              </span>
            </motion.button>
          ))}
        </div>
        {more > 0 && (
          <button onClick={() => (items ? setLimit((l) => l + 48) : remote.loadMore())} disabled={remote.loading} className="btn-dark mt-3 rounded-full py-2 text-sm disabled:opacity-60">
            {remote.loading ? 'Chargement…' : `Voir plus (${more.toLocaleString('fr-FR')})`}
          </button>
        )}
        {!items && remote.loading && !shown.length && <Loading />}
        {shown.length === 0 && !(remote.loading && !items) && <p className="py-6 text-center text-sm text-muted">Rien ne correspond.</p>}
      </motion.div>
    </motion.div>
  );
}

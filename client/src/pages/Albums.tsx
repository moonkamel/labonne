import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Album, Stamp } from '../lib/types';
import { RARITY_GLOW, RARITY_META, formatInt } from '../lib/rarity';
import { sfx } from '../lib/sfx';
import { CountUp, ErrorBox, InfiniteMore, Loading, PageTitle, ProgressRing } from '../components/ui';
import { useStamps } from '../lib/useStamps';
import { StampModal } from '../components/StampModal';
import { TradingCard, cardNumber } from '../components/TradingCard';
import { Burst, Confetti } from '../components/Fx';
import { stampImgFallback } from '../lib/images';

/** Deux teintes stables par album (dérivées du slug) pour sa couverture. */
function albumHues(slug: string): [string, string] {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return [`hsl(${h} 90% 58%)`, `hsl(${(h + 55) % 360} 85% 45%)`];
}

const REGION_ICONS: Record<string, string> = { europe: '🏰', afrique: '🦁', asie: '🏯', ameriques: '🗽', oceanie: '🏝️', monde: '🌍' };
const REGION_TABS = [
  ['', 'Tous'], ['europe', 'Europe'], ['afrique', 'Afrique'], ['asie', 'Asie'], ['ameriques', 'Amériques'], ['oceanie', 'Océanie'], ['monde', 'Monde'],
] as const;
type AlbumSort = 'progress' | 'name' | 'size';
/** Albums affichés par tranche (le catalogue massif en compte plusieurs centaines). */
const ALBUM_PAGE = 24;
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const ALBUM_ICONS: Record<string, string> = {
  'classiques-francais': '🇫🇷', colonies: '🧭', monaco: '🎰', europe: '🏰', ameriques: '🗽', themes: '🎨',
  'cat-urss': '☭', 'cat-inde': '🐘', 'cat-hongrie': '🎻', 'cat-bresil': '🦜', 'cat-indonesie': '🌋', 'cat-rda': '🧱',
  'cat-algerie': '🌴', 'cat-bielorussie': '🌾', 'cat-israel': '✡️', 'cat-moldavie': '🍇', 'cat-perou': '🦙', 'cat-france': '🥖',
};

export function AlbumsPage() {
  const { patchUser } = useAuth();
  const albums = useApi<{ albums: Album[] }>('/albums');
  const col = useApi<{ items: { stamp: Stamp; count: number }[] }>('/collection');
  const [q, setQ] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<AlbumSort>('progress');
  const [limit, setLimit] = useState(ALBUM_PAGE);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [open, setOpen] = useState<Stamp | null>(null);
  const [celebrate, setCelebrate] = useState<{ name: string; reward: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const owned = useMemo(() => new Map(col.data?.items.map((i) => [i.stamp.id, i.count])), [col.data]);
  const list = albums.data?.albums ?? [];
  const shown = useMemo(() => {
    const nq = norm(q.trim());
    const key: Record<AlbumSort, (a: Album) => number> = {
      // à réclamer d'abord, puis les plus avancés, puis l'ordre du catalogue
      progress: (a) => (a.complete && !a.claimed ? -2 : 0) - (a.total ? a.owned / a.total : 0) - (a.owned ? 1 : 0),
      name: () => 0,
      size: (a) => -a.total,
    };
    return list
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => (!region || a.region === region) && (!nq || norm(`${a.name} ${a.country ?? ''}`).includes(nq)))
      .sort((x, y) => (sort === 'name' ? x.a.name.localeCompare(y.a.name, 'fr') : key[sort](x.a) - key[sort](y.a) || x.i - y.i))
      .map(({ a }) => a);
  }, [list, q, region, sort]);
  const done = list.filter((a) => a.complete).length;
  const totalOwned = list.reduce((n, a) => n + a.owned, 0);
  const totalAll = list.reduce((n, a) => n + a.total, 0);

  async function claim(a: Album) {
    setErr(null);
    try {
      const r = await api<{ reward: number; coins: number }>(`/albums/${a.id}/claim`, { method: 'POST' });
      patchUser({ coins: r.coins });
      sfx.reveal(4);
      setCelebrate({ name: a.name, reward: r.reward });
      albums.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <PageTitle title="Albums" subtitle="Complète un album pour remporter sa récompense." />
      {err && <ErrorBox message={err} />}

      {list.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="panel relative mb-5 flex items-center gap-4 overflow-hidden p-4">
          <div className="pointer-events-none absolute -left-10 -top-16 h-44 w-44 rounded-full bg-gold/25 blur-3xl" />
          <ProgressRing value={totalAll ? totalOwned / totalAll : 0} size={84} stroke={8} colors={['#2de2e6', '#8b5cff', '#ff3d9a']}>
            <span className="font-serif text-lg font-black text-white">{totalAll ? Math.floor((totalOwned / totalAll) * 100) : 0}%</span>
          </ProgressRing>
          <div className="relative grid flex-1 grid-cols-2 gap-2">
            <div className="rounded-2xl bg-black/25 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted">🏆 Albums complétés</p>
              <p className="font-serif text-xl font-black text-white">
                <CountUp value={done} /> <span className="text-sm text-muted">/ {list.length}</span>
              </p>
            </div>
            <div className="rounded-2xl bg-black/25 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted">🃏 Emplacements remplis</p>
              <p className="font-serif text-xl font-black text-white">
                <CountUp value={totalOwned} /> <span className="text-sm text-muted">/ {formatInt(totalAll)}</span>
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {list.length > 8 && (
        <div className="panel mb-4 space-y-3 p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm opacity-60">🔎</span>
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setLimit(ALBUM_PAGE);
                }}
                placeholder="Chercher un pays, une période…"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-muted focus:border-neon-pink"
              />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value as AlbumSort)} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white" aria-label="Tri des albums">
              <option value="progress">Les plus avancés</option>
              <option value="name">Par nom</option>
              <option value="size">Les plus grands</option>
            </select>
          </div>
          <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3">
            {REGION_TABS.map(([k, label]) => (
              <button
                key={k}
                onClick={() => {
                  setRegion(k);
                  setLimit(ALBUM_PAGE);
                }}
                className={`relative shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${region === k ? 'text-ink' : 'chip text-muted hover:text-white'}`}
              >
                {region === k && <motion.span layoutId="album-region" className="absolute inset-0 rounded-full bg-gradient-to-r from-gold to-[#ff9a3d]" transition={{ type: 'spring', damping: 22, stiffness: 300 }} />}
                <span className="relative">
                  {k ? `${REGION_ICONS[k]} ` : ''}
                  {label}
                </span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted">{formatInt(shown.length)} albums</p>
        </div>
      )}

      {albums.loading && <Loading />}
      {albums.error && <ErrorBox message={albums.error} />}

      <div className="grid gap-4 lg:grid-cols-2">
        {shown.slice(0, limit).map((a, idx) => {
          const pct = a.total ? a.owned / a.total : 0;
          const [c1, c2] = albumHues(a.slug);
          const isOpen = expanded === a.id;
          const preview = a.preview ?? [];
          const claimable = a.complete && !a.claimed;
          return (
            <motion.div
              key={a.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx, 10) * 0.05, layout: { type: 'spring', damping: 24 } }}
              className={`panel relative overflow-hidden ${isOpen ? 'lg:col-span-2' : ''} ${claimable ? 'ring-2 ring-gold/70' : ''}`}
            >
              {/* couverture */}
              <button className="relative block w-full text-left" onClick={() => setExpanded(isOpen ? null : a.id)} aria-expanded={isOpen}>
                <div className="relative h-24 overflow-hidden" style={{ background: `linear-gradient(120deg, ${c1}, ${c2})` }}>
                  <div className="absolute inset-0 opacity-40 mix-blend-overlay" style={{ background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.5) 0 2px, transparent 2px 14px)' }} />
                  <div className="shine absolute inset-0 opacity-60" />
                  <span className="absolute -bottom-4 right-3 text-7xl opacity-30 drop-shadow">{ALBUM_ICONS[a.slug] ?? REGION_ICONS[a.region ?? ''] ?? '📒'}</span>
                  {/* éventail des plus belles cartes */}
                  <div className="absolute bottom-0 left-4 flex">
                    {preview.length ? (
                      preview.map((s, i) => (
                        <motion.img
                          key={s.id}
                          src={s.imageUrl}
                          onError={stampImgFallback(s.slug)}
                          alt=""
                          className="-mr-4 h-[72px] w-[54px] rounded-md border-2 bg-[#120c2c] object-contain p-0.5 shadow-lg"
                          style={{ borderColor: RARITY_GLOW[s.rarity], rotate: `${(i - 1) * 9}deg`, y: i === 1 ? -6 : 4 }}
                          whileHover={{ y: -14, rotate: 0, zIndex: 5 }}
                        />
                      ))
                    ) : (
                      <span className="mb-3 grid h-14 w-11 place-items-center rounded-md border-2 border-dashed border-white/60 text-lg font-black text-white/80">?</span>
                    )}
                  </div>
                  <span className={`absolute right-3 top-3 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${a.claimed ? 'bg-black/40 text-white/70' : 'bg-black/35 text-gold'}`}>
                    {a.claimed ? '✔ Obtenu' : <>🪙 {formatInt(a.rewardCoins)}</>}
                  </span>
                </div>

                <div className="flex items-center gap-3 p-4">
                  <ProgressRing value={pct} size={58} stroke={6} colors={[c1, c2]}>
                    <span className="text-xs font-black text-white">{Math.floor(pct * 100)}%</span>
                  </ProgressRing>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-serif text-base font-bold text-white">{a.name}</h2>
                    <p className="line-clamp-2 text-xs text-muted">{a.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-serif text-lg font-black text-white">
                      {a.owned}
                      <span className="text-sm text-muted">/{a.total}</span>
                    </p>
                    <motion.span animate={{ rotate: isOpen ? 180 : 0 }} className="inline-block text-muted">
                      ▾
                    </motion.span>
                  </div>
                </div>
              </button>

              {claimable && (
                <div className="px-4 pb-4">
                  <motion.button
                    onClick={() => claim(a)}
                    animate={{ scale: [1, 1.04, 1] }}
                    transition={{ repeat: Infinity, duration: 1.4 }}
                    className="btn-gold w-full rounded-xl py-2.5"
                  >
                    🏆 Réclamer {formatInt(a.rewardCoins)} pièces
                  </motion.button>
                </div>
              )}

              {/* pages du classeur */}
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35 }} className="overflow-hidden">
                    <AlbumPages slug={a.slug} owned={owned} onOpen={setOpen} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {shown.length > limit && (
        <div className="mt-6 text-center">
          <button onClick={() => setLimit((l) => l + ALBUM_PAGE)} className="btn-neon rounded-full px-6 py-2.5 text-sm">
            Voir plus d’albums · {formatInt(shown.length - limit)} restants
          </button>
        </div>
      )}

      {/* Célébration d'album complété */}
      <AnimatePresence>
        {celebrate && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCelebrate(null)}
          >
            <div className="pack-rays" style={{ ['--ray' as string]: 'rgba(255,200,61,.25)' }} />
            <Confetti count={80} />
            <motion.div initial={{ scale: 0.3, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 10 }} className="panel relative w-full max-w-sm p-6 text-center">
              <Burst color="#ffc83d" count={36} power={1.3} seed={9} />
              <motion.div animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} className="text-6xl">
                🏆
              </motion.div>
              <p className="text-gradient mt-3 font-serif text-2xl font-black uppercase">Album complété !</p>
              <p className="mt-1 text-sm text-muted">{celebrate.name}</p>
              <p className="mt-4 font-serif text-3xl font-black text-gold">
                +<CountUp value={celebrate.reward} /> 🪙
              </p>
              <button onClick={() => setCelebrate(null)} className="btn-neon mt-5 rounded-full px-6 py-2.5">
                Génial !
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <StampModal stamp={open} count={open ? owned.get(open.id) : undefined} locked={!!open && !owned.get(open.id)} onClose={() => setOpen(null)} />
    </div>
  );
}

/** Pages du classeur : les emplacements de l'album, chargés par pages depuis le serveur. */
function AlbumPages({ slug, owned, onOpen }: { slug: string; owned: Map<string, number>; onOpen: (s: Stamp) => void }) {
  const pages = useStamps({ album: slug, sort: 'year', limit: 48 }, 0);
  return (
    <div className="border-t border-white/10 bg-black/20 p-4">
      {pages.loading && !pages.stamps.length && <Loading />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {pages.stamps.map((s, i) => {
          const count = owned.get(s.id);
          return (
            <motion.div key={s.id} initial={{ opacity: 0, scale: 0.8, rotateY: 70 }} animate={{ opacity: 1, scale: 1, rotateY: 0 }} transition={{ delay: Math.min(i % 48, 21) * 0.025 }}>
              {count ? (
                <TradingCard stamp={s} count={count} tilt={false} size="md" onClick={() => onOpen(s)} />
              ) : (
                <button onClick={() => onOpen(s)} className="grid aspect-[5/7] w-full place-items-center rounded-[14px] border-2 border-dashed border-white/15 bg-white/[.03] transition hover:border-white/30">
                  <span className="text-center">
                    <span className="block font-serif text-sm font-black text-white/25">#{cardNumber(s.number)}</span>
                    <span className="mt-1 block text-[9px] font-bold uppercase tracking-wider" style={{ color: `${RARITY_GLOW[s.rarity]}99` }}>
                      {s.year}
                    </span>
                  </span>
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
      {pages.hasMore && <InfiniteMore loading={pages.loading} onMore={pages.loadMore} label={`Voir plus · ${formatInt(pages.total - pages.stamps.length)} emplacements`} />}
    </div>
  );
}

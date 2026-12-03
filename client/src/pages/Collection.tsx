import { motion } from 'framer-motion';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { CollectionResponse, Stamp } from '../lib/types';
import { filterStamps, type StampFilters } from '../lib/filters';
import { useFacets, useStamps } from '../lib/useStamps';
import { RARITIES, RARITY_GLOW, RARITY_META, formatEur, formatInt } from '../lib/rarity';
import { TradingCard } from '../components/TradingCard';
import { StampModal } from '../components/StampModal';
import { CountUp, ErrorBox, InfiniteMore, Loading, PageTitle, ProgressRing, Select } from '../components/ui';

type Sort = 'number' | 'rarity' | 'year' | 'cote';
type Show = 'all' | 'owned' | 'missing' | 'duplicates' | 'wished';

/** Cartes chargées par page (le catalogue peut compter 100 000 timbres). */
const PAGE = 48;

export function CollectionPage() {
  const col = useApi<CollectionResponse>('/collection');
  const facetData = useFacets();
  const [filters, setFilters] = useState<StampFilters>({});
  const [show, setShow] = useState<Show>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<Sort>('number');
  const [open, setOpen] = useState<Stamp | null>(null);

  const counts = useMemo(() => new Map(col.data?.items.map((i) => [i.stamp.id, i.count]) ?? []), [col.data]);
  const wished = useMemo(() => new Set(col.data?.wishlist ?? []), [col.data]);

  // Catalogue complet (jusqu'à 100 000 timbres) : recherche et filtres côté serveur, par pages.
  const remote = useStamps(
    show === 'duplicates'
      ? null
      : {
          q: filters.search,
          country: filters.country,
          region: filters.region,
          theme: filters.theme,
          rarity: filters.rarity || undefined,
          owned: show === 'owned' ? '1' : show === 'missing' ? '0' : undefined,
          wished: show === 'wished' ? '1' : undefined,
          sort,
          limit: PAGE,
        },
  );
  // Doublons : seulement des timbres possédés, filtrés localement.
  const duplicates = useMemo(() => {
    if (show !== 'duplicates') return [];
    const key: Record<Sort, (s: Stamp) => number> = {
      number: (s) => s.number,
      rarity: (s) => -RARITY_META[s.rarity].rank * 1e9 - s.coteEur,
      year: (s) => s.year,
      cote: (s) => -s.coteEur,
    };
    const items = (col.data?.items ?? []).filter((i) => i.count > 1).map((i) => i.stamp);
    return filterStamps(items, filters).sort((x, y) => key[sort](x) - key[sort](y));
  }, [show, col.data, filters, sort]);
  const visible = show === 'duplicates' ? duplicates : remote.stamps;
  const remaining = show === 'duplicates' ? 0 : Math.max(0, remote.total - remote.stamps.length);

  const byRarity = useMemo(() => {
    const mine: Partial<Record<string, number>> = {};
    for (const i of col.data?.items ?? []) mine[i.stamp.rarity] = (mine[i.stamp.rarity] ?? 0) + 1;
    return { all: (facetData?.rarities ?? {}) as Partial<Record<string, number>>, mine };
  }, [facetData, col.data]);
  const countries = useMemo(
    () => (facetData?.countries ?? []).filter((c) => !filters.region || c.region === filters.region),
    [facetData, filters.region],
  );
  const activeFilters = (['country', 'region', 'theme', 'rarity'] as const).filter((k) => filters[k]).length;

  const set = (k: keyof StampFilters) => (v: string) =>
    setFilters((p) => ({ ...p, [k]: v, ...(k === 'region' && p.country && !facetData?.countries.some((c) => c.name === p.country && c.region === v) ? { country: '' } : {}) }));
  const total = facetData?.total ?? 0;
  const owned = col.data?.distinct ?? 0;
  const openCount = open ? counts.get(open.id) : undefined;
  const loading = col.loading || (show !== 'duplicates' && remote.loading && remote.stamps.length === 0);
  const error = col.error ?? remote.error;

  async function toggleWish(s: Stamp) {
    const on = wished.has(s.id);
    await api(`/wishlist/${s.id}`, { method: on ? 'DELETE' : 'PUT' });
    col.setData((d) => (d ? { ...d, wishlist: on ? d.wishlist.filter((id) => id !== s.id) : [...d.wishlist, s.id] } : d));
  }

  const pct = total ? owned / total : 0;
  const SHOWS = [
    ['all', 'Toutes', total],
    ['owned', 'Possédées', owned],
    ['missing', 'Manquantes', Math.max(0, total - owned)],
    ['duplicates', 'Doublons', col.data?.duplicates ?? 0],
    ['wished', '★ Souhaits', wished.size],
  ] as const;

  return (
    <div>
      <PageTitle title="Ma collection" subtitle={col.data ? `${formatInt(col.data.totalCopies)} cartes dans ton classeur` : undefined} />
      {error && <ErrorBox message={error} />}

      {/* Tableau de bord */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="panel relative mb-4 overflow-hidden p-4 sm:p-5">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-neon-violet/30 blur-3xl" />
        <div className="relative flex items-center gap-4 sm:gap-6">
          <ProgressRing value={pct} size={112} stroke={10}>
            <span className="font-serif text-2xl font-black leading-none text-white">{Math.floor(pct * 100)}%</span>
            <span className="mt-1 text-[10px] font-bold text-muted">
              {formatInt(owned)} / {formatInt(total)}
            </span>
          </ProgressRing>
          <div className="min-w-0 max-w-lg flex-1 space-y-1.5">
            {RARITIES.map((r, i) => {
              const all = byRarity.all[r] ?? 0;
              const mine = byRarity.mine[r] ?? 0;
              const active = filters.rarity === r;
              return (
                <button
                  key={r}
                  onClick={() => set('rarity')(active ? '' : r)}
                  className={`group flex w-full items-center gap-2 text-left transition-opacity ${filters.rarity && !active ? 'opacity-40' : ''}`}
                  aria-pressed={active}
                >
                  <span className="w-[74px] shrink-0 truncate text-[10px] font-extrabold uppercase tracking-wide" style={{ color: RARITY_GLOW[r] }}>
                    {RARITY_META[r].label}
                  </span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <motion.span
                      className="block h-full rounded-full"
                      style={{ background: RARITY_GLOW[r], boxShadow: `0 0 8px ${RARITY_GLOW[r]}` }}
                      initial={{ width: 0 }}
                      animate={{ width: `${all ? (mine / all) * 100 : 0}%` }}
                      transition={{ delay: 0.2 + i * 0.08, duration: 0.8 }}
                    />
                  </span>
                  <span className="w-12 shrink-0 text-right text-[10px] font-bold tabular-nums text-muted group-hover:text-white">
                    {mine}/{all}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        {col.data && (
          <dl className="relative mt-4 grid grid-cols-3 gap-2 text-center">
            <Stat icon="💰" label="Cote cumulée" value={<CountUp value={col.data.coteTotal} format={formatEur} />} />
            <Stat icon="🪙" label="Valeur Bourse" value={<CountUp value={col.data.coinValue} />} />
            <Stat icon="🃏" label="Doublons" value={<CountUp value={col.data.duplicates} />} />
          </dl>
        )}
      </motion.div>

      {/* Onglets */}
      <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1" role="tablist">
        {SHOWS.map(([v, label, n]) => (
          <button key={v} role="tab" aria-selected={show === v} onClick={() => setShow(v)} className={`relative shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${show === v ? 'text-ink' : 'chip text-muted hover:text-white'}`}>
            {show === v && <motion.span layoutId="show-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-gold to-[#ff9a3d] shadow-[0_0_16px_rgba(255,200,61,.45)]" transition={{ type: 'spring', damping: 22, stiffness: 300 }} />}
            <span className="relative">
              {label} <span className="opacity-60">{formatInt(n)}</span>
            </span>
          </button>
        ))}
      </div>

      {/* Recherche et filtres */}
      <div className="panel mb-5 space-y-3 p-3">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm opacity-60">🔎</span>
          <input
            type="search"
            placeholder="Nom, pays, année, valeur, n° de catalogue…"
            value={filters.search ?? ''}
            onChange={(e) => set('search')(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-9 pr-3 text-sm text-white outline-none transition placeholder:text-muted focus:border-neon-pink focus:shadow-[0_0_0_3px_rgba(255,61,154,.2)]"
          />
        </div>
        <button type="button" onClick={() => setShowFilters((v) => !v)} className="flex items-center gap-1 text-sm font-bold text-gold sm:hidden">
          <motion.span animate={{ rotate: showFilters ? 90 : 0 }}>▸</motion.span> Filtres et tri{activeFilters ? ` (${activeFilters})` : ''}
        </button>
        <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-2 gap-2 sm:grid sm:grid-cols-5`}>
          <Select label="Région" value={filters.region ?? ''} onChange={set('region')} allLabel="Toutes" options={(facetData?.regions ?? []).map((r) => ({ value: r.key, label: `${r.name} (${formatInt(r.count)})` }))} />
          <Select label="Pays" value={filters.country ?? ''} onChange={set('country')} options={countries.map((c) => ({ value: c.name, label: `${c.name} (${formatInt(c.count)})` }))} />
          <Select label="Thème" value={filters.theme ?? ''} onChange={set('theme')} options={(facetData?.themes ?? []).map((t) => ({ value: t.name, label: t.name }))} />
          <Select label="Rareté" value={filters.rarity ?? ''} onChange={set('rarity')} allLabel="Toutes" options={RARITIES.map((r) => ({ value: r, label: RARITY_META[r].label }))} />
          <label className="flex flex-col text-[10px] font-bold uppercase tracking-wider text-muted">
            Tri
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="mt-1 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-sm font-normal normal-case text-white">
              <option value="number">Numéro</option>
              <option value="rarity">Rareté</option>
              <option value="cote">Cote</option>
              <option value="year">Année</option>
            </select>
          </label>
        </div>
      </div>

      {loading && <Loading />}
      {!loading && !remote.loading && visible.length === 0 && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-12 text-center">
          <motion.span animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 2 }} className="text-5xl">
            {show === 'wished' ? '⭐' : show === 'owned' ? '📭' : '🔍'}
          </motion.span>
          <p className="mt-3 max-w-xs text-sm text-muted">
            {show === 'wished' ? 'Ta liste de souhaits est vide : touche une carte manquante pour l’ajouter.' : show === 'owned' ? 'Ton classeur est vide : ouvre un booster dans la boutique !' : 'Aucune carte ici.'}
          </p>
          {show === 'owned' && (
            <Link to="/" className="btn-neon mt-4 rounded-full px-5 py-2 text-sm">
              Aller à la boutique
            </Link>
          )}
        </motion.div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {visible.map((s, i) => {
          const count = counts.get(s.id);
          return (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 24, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: Math.min(i % PAGE, 14) * 0.035, type: 'spring', damping: 18 }}
              whileHover={count ? { y: -6 } : undefined}
              className="relative"
            >
              <TradingCard
                stamp={s}
                count={count}
                locked={!count}
                badge={!count && wished.has(s.id) ? { label: '★', tone: 'new' } : undefined}
                onClick={() => setOpen(s)}
              />
            </motion.div>
          );
        })}
      </div>
      {remaining > 0 && (
        <InfiniteMore loading={remote.loading} onMore={remote.loadMore} label={`Voir plus · ${formatInt(remaining)} restantes`} />
      )}
      <StampModal
        stamp={open}
        count={openCount}
        locked={!!open && !openCount}
        onClose={() => setOpen(null)}
        actions={
          open &&
          (openCount ? (
            openCount > 1 && (
              <>
                <Link to="/bourse" className="btn-gold rounded-xl px-3 py-1.5 text-sm">
                  Vendre mes {openCount - 1} doublon{openCount > 2 ? 's' : ''}
                </Link>
                <Link to="/echanges" className="btn-dark rounded-xl px-3 py-1.5 text-sm">
                  Échanger
                </Link>
              </>
            )
          ) : (
            <>
              <button onClick={() => toggleWish(open)} className={`${wished.has(open.id) ? 'btn-dark' : 'btn-gold'} rounded-xl px-3 py-1.5 text-sm`}>
                {wished.has(open.id) ? '★ Retirer de mes souhaits' : '☆ Ajouter à mes souhaits'}
              </button>
              <Link to="/bourse" className="btn-dark rounded-xl px-3 py-1.5 text-sm">
                Chercher à la Bourse
              </Link>
            </>
          ))
        }
      />
    </div>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/5 bg-black/25 px-2 py-2.5">
      <dt className="text-[9px] font-bold uppercase tracking-wider text-muted">
        <span className="mr-0.5">{icon}</span> {label}
      </dt>
      <dd className="mt-0.5 truncate font-serif text-sm font-black text-white sm:text-base">{value}</dd>
    </div>
  );
}

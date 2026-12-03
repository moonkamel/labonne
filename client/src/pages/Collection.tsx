import { useMemo, useState } from 'react';
import { useApi } from '../lib/useApi';
import type { CollectionItem, Stamp } from '../lib/types';
import { facets, filterStamps, type StampFilters } from '../lib/filters';
import { RARITIES, RARITY_META } from '../lib/rarity';
import { TradingCard } from '../components/TradingCard';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle, Select } from '../components/ui';

type Sort = 'number' | 'rarity' | 'year' | 'cote';

export function CollectionPage() {
  const col = useApi<{ items: CollectionItem[]; totalCopies: number; distinct: number }>('/collection');
  const cat = useApi<{ stamps: Stamp[] }>('/stamps');
  const [filters, setFilters] = useState<StampFilters>({});
  const [showMissing, setShowMissing] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<Sort>('number');
  const [open, setOpen] = useState<{ stamp: Stamp; count?: number } | null>(null);

  const counts = useMemo(() => new Map(col.data?.items.map((i) => [i.stamp.id, i.count]) ?? []), [col.data]);
  const universe = useMemo(() => (showMissing ? cat.data?.stamps ?? [] : col.data?.items.map((i) => i.stamp) ?? []), [showMissing, cat.data, col.data]);
  const f = useMemo(() => facets(cat.data?.stamps ?? []), [cat.data]);
  const activeFilters = (['country', 'theme', 'rarity', 'album'] as const).filter((k) => filters[k]).length;
  const visible = useMemo(() => {
    const key: Record<Sort, (s: Stamp) => number> = {
      number: (s) => s.number,
      rarity: (s) => -RARITY_META[s.rarity].rank * 1e9 - s.coteEur,
      year: (s) => s.year,
      cote: (s) => -s.coteEur,
    };
    return [...filterStamps(universe, filters)].sort((a, b) => key[sort](a) - key[sort](b));
  }, [universe, filters, sort]);

  const set = (k: keyof StampFilters) => (v: string) => setFilters((p) => ({ ...p, [k]: v }));
  const total = cat.data?.stamps.length ?? 0;
  const owned = col.data?.distinct ?? 0;

  return (
    <div>
      <PageTitle title="Ma collection" subtitle={col.data ? `${col.data.totalCopies} cartes au total` : undefined} />
      {(col.error || cat.error) && <ErrorBox message={col.error ?? cat.error!} />}

      <div className="panel mb-4 p-4">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Progression</span>
          <span className="font-serif text-lg font-bold text-white">
            {owned} <span className="text-muted">/ {total}</span>
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-black/40">
          <div className="h-full rounded-full bg-gradient-to-r from-gold to-[#fff1b8] transition-all" style={{ width: `${total ? (owned / total) * 100 : 0}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {RARITIES.map((r) => {
            const all = cat.data?.stamps.filter((s) => s.rarity === r).length ?? 0;
            const mine = col.data?.items.filter((i) => i.stamp.rarity === r).length ?? 0;
            return (
              <button key={r} onClick={() => set('rarity')(filters.rarity === r ? '' : r)} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${RARITY_META[r].className} ${filters.rarity && filters.rarity !== r ? 'opacity-35' : ''}`}>
                {RARITY_META[r].label} {mine}/{all}
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel mb-5 space-y-3 p-3">
        <input
          type="search"
          placeholder="Rechercher un timbre, un pays, un graveur…"
          value={filters.search ?? ''}
          onChange={(e) => set('search')(e.target.value)}
          className="w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-white placeholder:text-muted"
        />
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setShowFilters((v) => !v)} className="text-sm font-semibold text-gold sm:hidden">
            {showFilters ? '▾' : '▸'} Filtres et tri{activeFilters ? ` (${activeFilters})` : ''}
          </button>
          <label className="ml-auto flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={showMissing} onChange={(e) => setShowMissing(e.target.checked)} className="accent-[#e2b43b]" />
            Afficher les cartes manquantes
          </label>
        </div>
        <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-2 gap-2 sm:grid sm:grid-cols-5`}>
          <Select label="Pays" value={filters.country ?? ''} onChange={set('country')} options={f.countries.map((c) => ({ value: c, label: c }))} />
          <Select label="Thème" value={filters.theme ?? ''} onChange={set('theme')} options={f.themes.map((t) => ({ value: t, label: t }))} />
          <Select label="Rareté" value={filters.rarity ?? ''} onChange={set('rarity')} allLabel="Toutes" options={RARITIES.map((r) => ({ value: r, label: RARITY_META[r].label }))} />
          <Select label="Album" value={filters.album ?? ''} onChange={set('album')} options={f.albums.map((a) => ({ value: a.slug, label: a.name }))} />
          <label className="flex flex-col text-[10px] font-bold uppercase tracking-wider text-muted">
            Tri
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="mt-1 rounded-lg border border-line bg-panel px-2 py-1.5 text-sm font-normal normal-case text-white">
              <option value="number">Numéro</option>
              <option value="rarity">Rareté</option>
              <option value="cote">Cote</option>
              <option value="year">Année</option>
            </select>
          </label>
        </div>
      </div>

      {(col.loading || cat.loading) && <Loading />}
      {!col.loading && col.data?.items.length === 0 && !showMissing && <p className="py-10 text-center text-muted">Votre classeur est vide : ouvrez un booster dans la boutique !</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {visible.map((s) => {
          const count = counts.get(s.id);
          return <TradingCard key={s.id} stamp={s} count={count} locked={!count} onClick={() => (count ? setOpen({ stamp: s, count }) : undefined)} />;
        })}
      </div>
      <StampModal stamp={open?.stamp ?? null} count={open?.count} onClose={() => setOpen(null)} />
    </div>
  );
}

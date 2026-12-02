import { useMemo, useState } from 'react';
import { useApi } from '../lib/useApi';
import type { CollectionItem, Stamp } from '../lib/types';
import { facets, filterStamps, type StampFilters } from '../lib/filters';
import { RARITIES, RARITY_META } from '../lib/rarity';
import { StampCard } from '../components/StampCard';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle, Select } from '../components/ui';

type Sort = 'rarity' | 'year' | 'cote';

export function CollectionPage() {
  const col = useApi<{ items: CollectionItem[]; totalCopies: number; distinct: number }>('/collection');
  const cat = useApi<{ stamps: Stamp[] }>('/stamps');
  const [filters, setFilters] = useState<StampFilters>({});
  const [showMissing, setShowMissing] = useState(false);
  const [sort, setSort] = useState<Sort>('rarity');
  const [showFilters, setShowFilters] = useState(false);
  const activeFilters = (['country', 'theme', 'rarity', 'album'] as const).filter((k) => filters[k]).length;
  const [open, setOpen] = useState<{ stamp: Stamp; count?: number } | null>(null);

  const counts = useMemo(() => new Map(col.data?.items.map((i) => [i.stamp.id, i.count]) ?? []), [col.data]);
  const universe = useMemo(
    () => (showMissing ? cat.data?.stamps ?? [] : col.data?.items.map((i) => i.stamp) ?? []),
    [showMissing, cat.data, col.data],
  );
  const f = useMemo(() => facets(cat.data?.stamps ?? []), [cat.data]);
  const visible = useMemo(() => {
    const list = filterStamps(universe, filters);
    const key: Record<Sort, (s: Stamp) => number> = {
      rarity: (s) => -RARITY_META[s.rarity].rank * 1e9 - s.coteEur,
      year: (s) => s.year,
      cote: (s) => -s.coteEur,
    };
    return [...list].sort((a, b) => key[sort](a) - key[sort](b));
  }, [universe, filters, sort]);

  const set = (k: keyof StampFilters) => (v: string) => setFilters((p) => ({ ...p, [k]: v }));
  const total = cat.data?.stamps.length ?? 0;

  return (
    <div>
      <PageTitle
        title="Ma collection"
        subtitle={col.data ? `${col.data.distinct} / ${total} timbres différents · ${col.data.totalCopies} cartes au total` : undefined}
      />
      {(col.error || cat.error) && <ErrorBox message={col.error ?? cat.error!} />}
      <div className="mb-4 space-y-2 rounded-2xl bg-white/60 p-3">
        <input
          type="search"
          placeholder="Rechercher un timbre, un pays, un graveur…"
          value={filters.search ?? ''}
          onChange={(e) => set('search')(e.target.value)}
          className="w-full rounded-lg border border-ink/15 bg-white/80 px-3 py-2 text-sm"
        />
        <button type="button" onClick={() => setShowFilters((v) => !v)} className="text-sm font-semibold text-sepia sm:hidden">
          {showFilters ? '▾' : '▸'} Filtres et tri{activeFilters ? ` (${activeFilters})` : ''}
        </button>
        <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-2 gap-2 sm:grid sm:grid-cols-5`}>
          <Select label="Pays" value={filters.country ?? ''} onChange={set('country')} options={f.countries.map((c) => ({ value: c, label: c }))} />
          <Select label="Thème" value={filters.theme ?? ''} onChange={set('theme')} options={f.themes.map((t) => ({ value: t, label: t }))} />
          <Select label="Rareté" value={filters.rarity ?? ''} onChange={set('rarity')} options={RARITIES.map((r) => ({ value: r, label: RARITY_META[r].label }))} />
          <Select label="Album" value={filters.album ?? ''} onChange={set('album')} options={f.albums.map((a) => ({ value: a.slug, label: a.name }))} />
          <label className="flex flex-col text-[11px] uppercase tracking-wide text-sepia">
            Tri
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="mt-0.5 rounded-lg border border-ink/15 bg-white/80 px-2 py-1.5 text-sm normal-case text-ink">
              <option value="rarity">Rareté</option>
              <option value="cote">Cote</option>
              <option value="year">Année</option>
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showMissing} onChange={(e) => setShowMissing(e.target.checked)} />
          Afficher aussi les timbres manquants
        </label>
      </div>
      {(col.loading || cat.loading) && <Loading />}
      {!col.loading && col.data?.items.length === 0 && !showMissing && (
        <p className="py-10 text-center text-sepia">Votre album est vide : ouvrez un booster dans la boutique !</p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {visible.map((s) => {
          const count = counts.get(s.id);
          return (
            <StampCard
              key={s.id}
              stamp={s}
              count={count}
              locked={!count}
              onClick={() => (count ? setOpen({ stamp: s, count }) : undefined)}
            />
          );
        })}
      </div>
      <StampModal stamp={open?.stamp ?? null} count={open?.count} onClose={() => setOpen(null)} />
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { CollectionResponse, Stamp } from '../lib/types';
import { facets, filterStamps, type StampFilters } from '../lib/filters';
import { RARITIES, RARITY_META, formatEur, formatInt } from '../lib/rarity';
import { TradingCard } from '../components/TradingCard';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle, Select } from '../components/ui';

type Sort = 'number' | 'rarity' | 'year' | 'cote';
type Show = 'all' | 'owned' | 'missing' | 'duplicates' | 'wished';

/** Cartes affichées par tranche (le catalogue compte plus de 1 000 timbres). */
const PAGE = 60;

export function CollectionPage() {
  const col = useApi<CollectionResponse>('/collection');
  const cat = useApi<{ stamps: Stamp[] }>('/stamps');
  const [filters, setFilters] = useState<StampFilters>({});
  const [show, setShow] = useState<Show>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<Sort>('number');
  const [open, setOpen] = useState<Stamp | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const counts = useMemo(() => new Map(col.data?.items.map((i) => [i.stamp.id, i.count]) ?? []), [col.data]);
  const wished = useMemo(() => new Set(col.data?.wishlist ?? []), [col.data]);
  const universe = useMemo(() => {
    const all = cat.data?.stamps ?? [];
    const pred: Record<Show, (s: Stamp) => boolean> = {
      all: () => true,
      owned: (s) => counts.has(s.id),
      missing: (s) => !counts.has(s.id),
      duplicates: (s) => (counts.get(s.id) ?? 0) > 1,
      wished: (s) => wished.has(s.id),
    };
    return all.filter(pred[show]);
  }, [show, cat.data, counts, wished]);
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

  useEffect(() => setLimit(PAGE), [filters, show, sort]);

  const set = (k: keyof StampFilters) => (v: string) => setFilters((p) => ({ ...p, [k]: v }));
  const total = cat.data?.stamps.length ?? 0;
  const owned = col.data?.distinct ?? 0;
  const openCount = open ? counts.get(open.id) : undefined;

  async function toggleWish(s: Stamp) {
    const on = wished.has(s.id);
    await api(`/wishlist/${s.id}`, { method: on ? 'DELETE' : 'PUT' });
    col.setData((d) => (d ? { ...d, wishlist: on ? d.wishlist.filter((id) => id !== s.id) : [...d.wishlist, s.id] } : d));
  }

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
        {col.data && (
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="Cote cumulée" value={formatEur(col.data.coteTotal)} />
            <Stat label="Valeur Bourse" value={`🪙 ${formatInt(col.data.coinValue)}`} />
            <Stat label="Doublons" value={formatInt(col.data.duplicates)} />
          </dl>
        )}
      </div>

      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', 'Toutes'],
            ['owned', `Possédées (${owned})`],
            ['missing', `Manquantes (${Math.max(0, total - owned)})`],
            ['duplicates', `Doublons (${col.data?.duplicates ?? 0})`],
            ['wished', `★ Souhaitées (${wished.size})`],
          ] as const
        ).map(([v, label]) => (
          <button key={v} onClick={() => setShow(v)} className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${show === v ? 'bg-gold text-ink' : 'chip text-muted'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="panel mb-5 space-y-3 p-3">
        <input
          type="search"
          placeholder="Rechercher un timbre, un pays, un graveur…"
          value={filters.search ?? ''}
          onChange={(e) => set('search')(e.target.value)}
          className="w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-white placeholder:text-muted"
        />
        <button type="button" onClick={() => setShowFilters((v) => !v)} className="text-sm font-semibold text-gold sm:hidden">
          {showFilters ? '▾' : '▸'} Filtres et tri{activeFilters ? ` (${activeFilters})` : ''}
        </button>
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
      {!col.loading && !cat.loading && visible.length === 0 && (
        <p className="py-10 text-center text-muted">
          {show === 'wished' ? 'Votre liste de souhaits est vide : touchez une carte manquante pour l’ajouter.' : show === 'owned' ? 'Votre classeur est vide : ouvrez un booster dans la boutique !' : 'Aucune carte ici.'}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {visible.slice(0, limit).map((s) => {
          const count = counts.get(s.id);
          return (
            <TradingCard
              key={s.id}
              stamp={s}
              count={count}
              locked={!count}
              badge={!count && wished.has(s.id) ? { label: '★', tone: 'new' } : undefined}
              onClick={() => setOpen(s)}
            />
          );
        })}
      </div>
      {visible.length > limit && (
        <div className="mt-5 text-center">
          <button onClick={() => setLimit((l) => l + PAGE * 2)} className="btn-dark rounded-xl px-5 py-2 text-sm">
            Voir plus ({formatInt(visible.length - limit)} restantes)
          </button>
        </div>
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/25 px-2 py-2">
      <dt className="text-[9px] font-bold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="truncate font-serif text-sm font-bold text-white">{value}</dd>
    </div>
  );
}

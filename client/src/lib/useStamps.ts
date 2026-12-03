import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Facets, Stamp, StampPage } from './types';

export interface StampQuery {
  q?: string;
  country?: string;
  region?: string;
  rarity?: string;
  album?: string;
  theme?: string;
  owned?: '0' | '1';
  wished?: '1';
  ids?: string;
  sort?: 'number' | 'year' | 'year-desc' | 'cote' | 'rarity' | 'name';
  limit?: number;
}

export function stampsPath(q: StampQuery, page = 1): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') p.set(k, String(v));
  p.set('page', String(page));
  return `/stamps?${p}`;
}

/**
 * Catalogue paginé côté serveur (jusqu'à 100 000 timbres) : la recherche est
 * temporisée, « loadMore » ajoute la page suivante, toute nouvelle requête repart de zéro.
 */
export function useStamps(query: StampQuery | null, debounceMs = 250) {
  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(!!query);
  const [error, setError] = useState<string | null>(null);
  const key = query ? JSON.stringify(query) : null;
  const seq = useRef(0);

  useEffect(() => {
    if (!key) return;
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api<StampPage>(stampsPath(JSON.parse(key), 1));
        if (id !== seq.current) return;
        setStamps(r.stamps);
        setTotal(r.total);
        setPage(1);
        setPages(r.pages);
        setError(null);
      } catch (e) {
        if (id === seq.current) setError((e as Error).message);
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, debounceMs);
    return () => clearTimeout(t);
  }, [key, debounceMs]);

  async function loadMore() {
    if (!key || loading || page >= pages) return;
    const id = seq.current;
    setLoading(true);
    try {
      const r = await api<StampPage>(stampsPath(JSON.parse(key), page + 1));
      if (id !== seq.current) return;
      setStamps((s) => [...s, ...r.stamps.filter((x) => !s.some((y) => y.id === x.id))]);
      setPage(r.page);
      setPages(r.pages);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }

  return { stamps, total, loading, error, loadMore, hasMore: page < pages, setStamps };
}

let facetCache: Promise<Facets> | null = null;
/** Facettes du catalogue (pays, régions, thèmes…), chargées une fois par session. */
export function useFacets() {
  const [facets, setFacets] = useState<Facets | null>(null);
  useEffect(() => {
    facetCache ??= api<Facets>('/stamps/facets').catch((e) => {
      facetCache = null;
      throw e;
    });
    facetCache.then(setFacets, () => undefined);
  }, []);
  return facets;
}

/** Charge une liste précise de timbres (par identifiants), par lots de 200. */
export async function fetchStampsByIds(ids: string[]): Promise<Stamp[]> {
  const out: Stamp[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    out.push(...(await api<StampPage>(stampsPath({ ids: chunk.join(','), limit: 200 }))).stamps);
  }
  return out;
}

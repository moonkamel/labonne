import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Booster, Stamp } from '../lib/types';
import { BoosterOpening, type DrawnCard } from '../components/BoosterOpening';
import { BoosterPack } from '../components/BoosterPack';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle } from '../components/ui';
import { RARITIES, RARITY_META } from '../lib/rarity';

const RATES = { COMMON: 60, UNCOMMON: 25, RARE: 10, EPIC: 4, LEGENDARY: 1 } as const;

export function ShopPage() {
  const { user, patchUser } = useAuth();
  const { data, error, loading } = useApi<{ boosters: Booster[] }>('/boosters');
  const [opening, setOpening] = useState<{ booster: Booster; cards: DrawnCard[] | null } | null>(null);
  const [inspect, setInspect] = useState<Stamp | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function open(b: Booster, useFree: boolean) {
    setErr(null);
    setOpening({ booster: b, cards: null });
    try {
      const res = await api<{ cards: DrawnCard[]; coins: number; freeBoosters: number }>(`/boosters/${b.id}/open`, { method: 'POST', json: { useFree } });
      setOpening({ booster: b, cards: res.cards });
      patchUser({ coins: res.coins, freeBoosters: res.freeBoosters });
    } catch (e) {
      setOpening(null);
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <PageTitle title="Boutique" subtitle={`Bonjour ${user?.username} ! Chaque booster contient 5 cartes-timbres.`} />
      {err && <ErrorBox message={err} />}
      <div className="panel mb-6 flex flex-wrap items-center gap-1.5 p-3 text-xs">
        <span className="mr-1 font-bold uppercase tracking-wider text-muted">Taux par carte</span>
        {RARITIES.map((r) => (
          <span key={r} className={`rounded-full px-2 py-0.5 font-bold ${RARITY_META[r].className}`}>
            {RARITY_META[r].label} {RATES[r]} %
          </span>
        ))}
      </div>
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.boosters.map((b, i) => (
          <motion.div key={b.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="panel flex gap-4 p-4">
            <motion.div whileHover={{ rotate: -6, scale: 1.06, y: -4 }}>
              <BoosterPack name={b.name} slug={b.slug} />
            </motion.div>
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="font-serif text-lg font-bold leading-tight text-white">{b.name}</h2>
              <p className="text-sm text-muted">{b.description}</p>
              <p className="mt-1 text-xs text-muted/80">{b.poolSize} cartes possibles · 5 par paquet</p>
              <div className="mt-auto flex gap-2 pt-3">
                <button onClick={() => open(b, false)} disabled={(user?.coins ?? 0) < b.priceCoins} className="btn-dark flex-1 rounded-xl py-2 disabled:opacity-40">
                  🪙 {b.priceCoins}
                </button>
                {(user?.freeBoosters ?? 0) > 0 && (
                  <button onClick={() => open(b, true)} className="btn-gold flex-1 rounded-xl py-2">
                    Gratuit
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      <AnimatePresence>
        {opening && (
          <BoosterOpening boosterName={opening.booster.name} boosterSlug={opening.booster.slug} cards={opening.cards} onClose={() => setOpening(null)} onInspect={setInspect} />
        )}
      </AnimatePresence>
      <StampModal stamp={inspect} onClose={() => setInspect(null)} />
    </div>
  );
}

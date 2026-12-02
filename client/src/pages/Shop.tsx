import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Booster, Stamp } from '../lib/types';
import { BoosterOpening, type DrawnCard } from '../components/BoosterOpening';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle } from '../components/ui';
import { RARITIES, RARITY_META } from '../lib/rarity';

const RATES = { COMMON: 60, UNCOMMON: 25, RARE: 10, EPIC: 4, LEGENDARY: 1 } as const;

export function ShopPage() {
  const { user, patchUser } = useAuth();
  const { data, error, loading } = useApi<{ boosters: Booster[] }>('/boosters');
  const [opening, setOpening] = useState<{ name: string; cards: DrawnCard[] | null } | null>(null);
  const [inspect, setInspect] = useState<Stamp | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function open(b: Booster, useFree: boolean) {
    setErr(null);
    setOpening({ name: b.name, cards: null });
    try {
      const res = await api<{ cards: DrawnCard[]; coins: number; freeBoosters: number }>(`/boosters/${b.id}/open`, { method: 'POST', json: { useFree } });
      setOpening({ name: b.name, cards: res.cards });
      patchUser({ coins: res.coins, freeBoosters: res.freeBoosters });
    } catch (e) {
      setOpening(null);
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <PageTitle title="Boutique" subtitle={`Bonjour ${user?.username} ! Chaque booster contient 5 timbres.`} />
      {err && <ErrorBox message={err} />}
      <div className="mb-5 flex flex-wrap gap-1.5 rounded-2xl bg-white/60 p-3 text-xs">
        <span className="mr-1 font-semibold text-sepia">Probabilités par carte :</span>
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
          <motion.div
            key={b.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="flex flex-col rounded-3xl bg-gradient-to-br from-white/90 to-paper-dark p-4 shadow-md"
          >
            <div className="mb-3 flex items-start gap-3">
              <motion.div whileHover={{ rotate: -8, scale: 1.08 }} className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg border-2 border-legendary bg-gradient-to-br from-stamp-red to-[#5c1420] text-2xl shadow">
                📮
              </motion.div>
              <div>
                <h2 className="font-serif text-lg font-bold leading-tight">{b.name}</h2>
                <p className="text-sm text-sepia">{b.description}</p>
                <p className="mt-1 text-xs text-ink/60">{b.poolSize} timbres possibles</p>
              </div>
            </div>
            <div className="mt-auto flex gap-2">
              <button
                onClick={() => open(b, false)}
                disabled={(user?.coins ?? 0) < b.priceCoins}
                className="flex-1 rounded-xl bg-ink py-2.5 font-bold text-paper disabled:opacity-40"
              >
                🪙 {b.priceCoins}
              </button>
              {(user?.freeBoosters ?? 0) > 0 && (
                <button onClick={() => open(b, true)} className="flex-1 rounded-xl bg-stamp-red py-2.5 font-bold text-white">
                  🎁 Gratuit
                </button>
              )}
            </div>
          </motion.div>
        ))}
      </div>
      <AnimatePresence>
        {opening && <BoosterOpening boosterName={opening.name} cards={opening.cards} onClose={() => setOpening(null)} onInspect={setInspect} />}
      </AnimatePresence>
      <StampModal stamp={inspect} onClose={() => setInspect(null)} />
    </div>
  );
}

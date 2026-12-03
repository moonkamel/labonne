import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Booster, Stamp } from '../lib/types';
import { BoosterOpening, type DrawnCard } from '../components/BoosterOpening';
import { BoosterPack, packColors } from '../components/BoosterPack';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle } from '../components/ui';
import { RARITIES, RARITY_GLOW, RARITY_META } from '../lib/rarity';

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

  const free = (user?.freeBoosters ?? 0) > 0;
  return (
    <div>
      <PageTitle title="Boutique" subtitle={`Salut ${user?.username} ! Chaque booster contient 5 cartes-timbres.`} />
      {err && <ErrorBox message={err} />}
      {free && (
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-5 overflow-hidden rounded-2xl bg-gradient-to-r from-neon-pink via-neon-violet to-neon-cyan p-[2px]">
          <div className="flex items-center gap-3 rounded-[14px] bg-table/85 px-4 py-3">
            <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ repeat: Infinity, duration: 1.8 }} className="text-3xl">
              🎁
            </motion.span>
            <p className="text-sm">
              <b className="font-serif text-white">{user!.freeBoosters} booster{user!.freeBoosters > 1 ? 's' : ''} offert{user!.freeBoosters > 1 ? 's' : ''} !</b>
              <span className="block text-muted">Choisis un paquet et touche « Gratuit ».</span>
            </p>
          </div>
        </motion.div>
      )}
      <div className="mb-6 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="mr-1 font-bold uppercase tracking-wider text-muted">Chances par carte</span>
        {RARITIES.map((r) => (
          <span key={r} className="chip rounded-full px-2.5 py-1 font-bold" style={{ color: RARITY_GLOW[r], boxShadow: r === 'LEGENDARY' || r === 'EPIC' ? `0 0 12px ${RARITY_GLOW[r]}55` : undefined }}>
            {RARITY_META[r].label} {RATES[r]} %
          </span>
        ))}
      </div>
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {data?.boosters.map((b, i) => {
          const c = packColors(b.slug);
          const afford = (user?.coins ?? 0) >= b.priceCoins;
          return (
            <motion.div
              key={b.id}
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: i * 0.05, type: 'spring', damping: 16 }}
              className="panel group relative flex flex-col items-center overflow-hidden p-3 text-center"
            >
              <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full opacity-40 blur-3xl transition-opacity group-hover:opacity-80" style={{ background: c.a }} />
              <motion.button
                aria-label={`Ouvrir ${b.name}`}
                onClick={() => (free ? open(b, true) : afford && open(b, false))}
                whileHover={{ rotate: -5, scale: 1.08, y: -6 }}
                whileTap={{ scale: 0.94 }}
                animate={{ y: [0, -4, 0] }}
                transition={{ y: { repeat: Infinity, duration: 3 + (i % 3) * 0.4, ease: 'easeInOut' } }}
                className="relative my-2"
              >
                <BoosterPack name={b.name} slug={b.slug} />
              </motion.button>
              <h2 className="relative font-serif text-sm font-bold leading-tight text-white">{b.name.replace('Booster ', '')}</h2>
              <p className="relative mt-1 line-clamp-2 text-[11px] text-muted">{b.description}</p>
              <p className="relative mt-1 text-[10px] font-bold uppercase tracking-wider text-muted/70">{b.poolSize} cartes possibles</p>
              <div className="relative mt-auto flex w-full gap-1.5 pt-3">
                <button onClick={() => open(b, false)} disabled={!afford} className="btn-dark flex-1 rounded-xl py-2 text-sm disabled:opacity-40">
                  🪙 {b.priceCoins}
                </button>
                {free && (
                  <button onClick={() => open(b, true)} className="btn-gold flex-1 rounded-xl py-2 text-sm">
                    Gratuit
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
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

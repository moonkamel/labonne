import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import type { Booster, Stamp } from '../lib/types';
import { BoosterOpening, type DrawnCard } from '../components/BoosterOpening';
import { BoosterPack, packColors } from '../components/BoosterPack';
import { StampModal } from '../components/StampModal';
import { ErrorBox, Loading, PageTitle } from '../components/ui';
import { RARITIES, RARITY_GLOW, RARITY_META, formatInt } from '../lib/rarity';
import { sfx } from '../lib/sfx';

const RATES = { COMMON: 60, UNCOMMON: 25, RARE: 10, EPIC: 4, LEGENDARY: 1 } as const;

export function ShopPage() {
  const { user, patchUser } = useAuth();
  const { data, error, loading } = useApi<{ boosters: Booster[] }>('/boosters');
  const [opening, setOpening] = useState<{ booster: Booster; cards: DrawnCard[] | null } | null>(null);
  const [inspect, setInspect] = useState<Stamp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState(0);
  const [dir, setDir] = useState(1);

  const boosters = data?.boosters ?? [];
  const featured = boosters[sel];
  const free = (user?.freeBoosters ?? 0) > 0;
  const coins = user?.coins ?? 0;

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

  function go(step: number) {
    if (!boosters.length) return;
    setDir(step);
    setSel((i) => (i + step + boosters.length) % boosters.length);
    sfx.next();
  }
  function select(i: number) {
    setDir(i > sel ? 1 : -1);
    setSel(i);
    sfx.next();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function onSwipe(_: unknown, info: PanInfo) {
    if (info.offset.x < -60 || info.velocity.x < -400) go(1);
    else if (info.offset.x > 60 || info.velocity.x > 400) go(-1);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (opening) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div>
      <PageTitle title="Boutique" subtitle={`Salut ${user?.username} ! Choisis ton booster : 5 cartes-timbres par paquet.`} />
      {err && <ErrorBox message={err} />}
      {free && (
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-5 overflow-hidden rounded-2xl bg-gradient-to-r from-neon-pink via-neon-violet to-neon-cyan p-[2px]">
          <div className="flex items-center gap-3 rounded-[14px] bg-table/85 px-4 py-3">
            <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ repeat: Infinity, duration: 1.8 }} className="text-3xl">
              🎁
            </motion.span>
            <p className="text-sm">
              <b className="font-serif text-white">
                {user!.freeBoosters} booster{user!.freeBoosters > 1 ? 's' : ''} offert{user!.freeBoosters > 1 ? 's' : ''} !
              </b>
              <span className="block text-muted">Choisis un paquet et touche « Ouvrir gratuitement ».</span>
            </p>
          </div>
        </motion.div>
      )}
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {/* ───── Vitrine : booster vedette, à faire défiler ───── */}
      {featured && (
        <section className="panel relative mb-6 overflow-hidden px-4 pb-5 pt-4" aria-roledescription="carrousel" aria-label="Boosters">
          <motion.div
            className="pointer-events-none absolute inset-0"
            animate={{ background: `radial-gradient(circle at 50% 38%, ${packColors(featured.slug).a}66, transparent 62%)` }}
            transition={{ duration: 0.5 }}
          />
          <div className="pack-rays opacity-60" style={{ ['--ray' as string]: `${packColors(featured.slug).a}30`, top: '38%' }} />

          <div className="relative flex items-center justify-between gap-2">
            <ArrowBtn label="Booster précédent" onClick={() => go(-1)}>
              ‹
            </ArrowBtn>
            <div className="relative h-[250px] flex-1 sm:h-[360px]">
              <AnimatePresence initial={false} custom={dir} mode="popLayout">
                <motion.div
                  key={featured.id}
                  custom={dir}
                  className="absolute inset-0 flex cursor-grab items-center justify-center active:cursor-grabbing"
                  initial={{ x: dir * 220, opacity: 0, rotateY: dir * -60, scale: 0.7 }}
                  animate={{ x: 0, opacity: 1, rotateY: 0, scale: 1 }}
                  exit={{ x: dir * -220, opacity: 0, rotateY: dir * 60, scale: 0.7 }}
                  transition={{ type: 'spring', damping: 20, stiffness: 180 }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.5}
                  onDragEnd={onSwipe}
                  style={{ perspective: 1000 }}
                >
                  <motion.div
                    animate={{ y: [0, -12, 0], rotateZ: [-2, 2, -2] }}
                    transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
                    style={{ filter: `drop-shadow(0 0 30px ${packColors(featured.slug).a}aa)` }}
                    className="origin-center scale-[0.7] sm:scale-100"
                  >
                    <BoosterPack name={featured.name} slug={featured.slug} large />
                  </motion.div>
                </motion.div>
              </AnimatePresence>
            </div>
            <ArrowBtn label="Booster suivant" onClick={() => go(1)}>
              ›
            </ArrowBtn>
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={featured.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="relative text-center">
              <h2 className="font-serif text-xl font-black text-white sm:text-2xl">{featured.name.replace('Booster ', '')}</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted">{featured.description}</p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-muted/80">
                {formatInt(featured.poolSize)} cartes possibles · {featured.cardsPerBooster} par paquet
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="relative mt-4 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
            {free && (
              <motion.button whileTap={{ scale: 0.95 }} onClick={() => open(featured, true)} className="btn-gold w-full max-w-xs rounded-full px-8 py-3 text-base sm:w-auto">
                🎁 Ouvrir gratuitement
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => open(featured, false)}
              disabled={coins < featured.priceCoins}
              className={`${free ? 'btn-dark' : 'btn-neon'} w-full max-w-xs rounded-full px-8 py-3 text-base disabled:opacity-40 sm:w-auto`}
            >
              {coins < featured.priceCoins ? `Il te manque 🪙 ${formatInt(featured.priceCoins - coins)}` : <>Ouvrir · 🪙 {formatInt(featured.priceCoins)}</>}
            </motion.button>
          </div>

          <div className="relative mt-4 flex justify-center gap-1.5">
            {boosters.map((b, i) => (
              <button key={b.id} onClick={() => select(i)} aria-label={b.name} className="p-1">
                <motion.span
                  className="block h-2 rounded-full"
                  animate={{ width: i === sel ? 22 : 8, background: i === sel ? packColors(b.slug).a : 'rgba(255,255,255,.25)' }}
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ───── Probabilités ───── */}
      <section className="panel mb-6 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Chances par carte</span>
          <span className="text-[11px] text-muted">identiques pour tous les boosters</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
          {RARITIES.map((r, i) => (
            <motion.span
              key={r}
              className="h-full"
              style={{ background: RARITY_GLOW[r], boxShadow: r === 'LEGENDARY' ? `0 0 10px ${RARITY_GLOW[r]}` : undefined }}
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(RATES[r], 2.5)}%` }}
              transition={{ delay: 0.2 + i * 0.1, duration: 0.6 }}
            />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {RARITIES.map((r) => (
            <span key={r} className="flex items-center gap-1 text-[11px] font-bold" style={{ color: RARITY_GLOW[r] }}>
              <span className="h-2 w-2 rounded-full" style={{ background: RARITY_GLOW[r] }} />
              {RARITY_META[r].label} {RATES[r]} %
            </span>
          ))}
        </div>
      </section>

      {/* ───── Tous les boosters ───── */}
      <h2 className="mb-3 font-serif text-lg font-bold text-white">Tous les boosters</h2>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
        {boosters.map((b, i) => {
          const active = i === sel;
          return (
            <motion.button
              key={b.id}
              onClick={() => select(i)}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              whileHover={{ y: -6, rotate: -3 }}
              whileTap={{ scale: 0.94 }}
              className={`relative flex flex-col items-center rounded-2xl border p-2 text-center transition-colors ${active ? 'border-white/40 bg-white/10' : 'border-white/5 bg-white/[.03]'}`}
              style={active ? { boxShadow: `0 0 22px ${packColors(b.slug).a}66` } : undefined}
            >
              <BoosterPack name={b.name} slug={b.slug} />
              <span className="mt-1.5 line-clamp-1 text-[10px] font-bold text-white">{b.name.replace('Booster ', '')}</span>
              <span className="text-[10px] font-black text-gold">🪙 {formatInt(b.priceCoins)}</span>
            </motion.button>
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

function ArrowBtn({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <motion.button
      aria-label={label}
      onClick={onClick}
      whileHover={{ scale: 1.12 }}
      whileTap={{ scale: 0.9 }}
      className="chip z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full text-2xl font-black leading-none text-white"
    >
      {children}
    </motion.button>
  );
}

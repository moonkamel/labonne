import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import type { Stamp } from '../lib/types';
import { RarityBadge } from './RarityBadge';
import { formatEur, formatInt } from '../lib/rarity';

interface Props {
  stamp: Stamp | null;
  count?: number;
  onClose: () => void;
}

/** Fiche complète d'un timbre : caractéristiques + onglet « Histoire ». */
export function StampModal({ stamp, count, onClose }: Props) {
  const [tab, setTab] = useState<'fiche' | 'histoire'>('histoire');
  return (
    <AnimatePresence>
      {stamp && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={stamp.name}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper shadow-2xl sm:rounded-3xl"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex justify-center p-6" style={{ background: `linear-gradient(180deg, ${stamp.color}33, transparent)` }}>
              <button onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 rounded-full bg-white/80 px-3 py-1 text-lg">
                ×
              </button>
              <motion.img
                src={stamp.imageUrl}
                alt={stamp.name}
                className={`max-h-60 max-w-full rounded object-contain glow-${stamp.rarity}`}
                initial={{ rotate: -6, scale: 0.9 }}
                animate={{ rotate: 0, scale: 1 }}
              />
            </div>
            <div className="space-y-4 px-5 pb-6">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <RarityBadge rarity={stamp.rarity} />
                  {count ? <span className="text-xs text-sepia">{count} exemplaire{count > 1 ? 's' : ''}</span> : null}
                </div>
                <h2 className="font-serif text-2xl leading-tight">{stamp.name}</h2>
                <p className="text-sm text-sepia">
                  {stamp.country} · {stamp.year}
                  {stamp.album ? ` · Album « ${stamp.album.name} »` : ''}
                </p>
              </div>

              <div className="flex rounded-full bg-paper-dark p-1 text-sm font-semibold" role="tablist">
                {(['histoire', 'fiche'] as const).map((t) => (
                  <button
                    key={t}
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={`flex-1 rounded-full py-1.5 transition ${tab === t ? 'bg-ink text-paper' : 'text-ink/70'}`}
                  >
                    {t === 'histoire' ? 'Histoire' : 'Fiche technique'}
                  </button>
                ))}
              </div>

              {tab === 'histoire' ? (
                <div className="space-y-4">
                  <p className="font-serif text-[15px] leading-relaxed first-letter:float-left first-letter:mr-1 first-letter:text-4xl first-letter:font-bold first-letter:text-stamp-red">
                    {stamp.history}
                  </p>
                  {stamp.funFact && (
                    <aside className="rounded-2xl border-2 border-dashed border-legendary bg-legendary/10 p-3 text-sm">
                      <p className="mb-1 font-bold">💡 Le saviez-vous ?</p>
                      <p>{stamp.funFact}</p>
                    </aside>
                  )}
                  <p className="text-xs italic text-sepia">Source : {stamp.source}</p>
                  {stamp.imageSource && (
                    <p className="text-[11px] text-sepia">
                      Image : {stamp.imageAuthor} ·{' '}
                      <a href={stamp.imageSource} target="_blank" rel="noreferrer" className="underline">
                        {stamp.imageLicense}, Wikimedia Commons
                      </a>
                    </p>
                  )}
                </div>
              ) : (
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <Info label="Cote indicative" value={formatEur(stamp.coteEur)} />
                  <Info label="Tirage" value={stamp.tirage ? `${formatInt(stamp.tirage)} ex.` : 'Inconnu'} />
                  <Info label="Année" value={String(stamp.year)} />
                  <Info label="Valeur faciale" value={stamp.faceValue} />
                  <Info label="Dessinateur / graveur" value={stamp.designer ?? 'Non attribué'} wide />
                  <Info label="Impression" value={stamp.printing ?? '—'} wide />
                  <Info label="Thèmes" value={stamp.themes.join(' · ')} wide />
                </dl>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Info({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`rounded-xl bg-white/70 p-3 ${wide ? 'col-span-2' : ''}`}>
      <dt className="text-[11px] uppercase tracking-wide text-sepia">{label}</dt>
      <dd className="font-serif">{value}</dd>
    </div>
  );
}

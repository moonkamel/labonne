import { AnimatePresence, motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import type { Stamp } from '../lib/types';
import { RarityBadge } from './RarityBadge';
import { TradingCard } from './TradingCard';
import { Segmented } from './ui';
import { formatEur, formatInt } from '../lib/rarity';

interface Props {
  stamp: Stamp | null;
  count?: number;
  /** Carte pas encore possédée : affichée désaturée. */
  locked?: boolean;
  /** Actions contextuelles (liste de souhaits, vente…) affichées sous le titre. */
  actions?: ReactNode;
  onClose: () => void;
}

/** Vue détaillée : la carte en grand + onglets « Histoire » et « Fiche technique ». */
export function StampModal({ stamp, count, locked, actions, onClose }: Props) {
  const [tab, setTab] = useState<'histoire' | 'fiche'>('histoire');
  return (
    <AnimatePresence>
      {stamp && (
        <motion.div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <div className="flex min-h-full items-end justify-center sm:items-center sm:p-6">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={stamp.name}
              className="relative w-full max-w-3xl rounded-t-3xl border border-line bg-table-2 p-5 shadow-2xl sm:rounded-3xl"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: 'spring', damping: 24, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 z-10 h-9 w-9 rounded-full bg-white/10 text-xl text-white">
                ×
              </button>
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                <motion.div initial={{ rotateY: -90 }} animate={{ rotateY: 0 }} transition={{ type: 'spring', damping: 16 }}>
                  <div className={locked ? "grayscale-[.7]" : ""}>
                    <TradingCard stamp={stamp} size="lg" count={count} />
                  </div>
                </motion.div>
                <div className="w-full min-w-0 flex-1 space-y-4">
                  <div className="pr-10">
                    <div className="mb-1 flex items-center gap-2">
                      <RarityBadge rarity={stamp.rarity} />
                      {count ? <span className="text-xs text-muted">{count} exemplaire{count > 1 ? 's' : ''}</span> : null}
                      {locked ? <span className="text-xs font-bold text-stamp-red">Pas encore dans votre collection</span> : null}
                    </div>
                    <h2 className="font-serif text-2xl leading-tight text-white">{stamp.name}</h2>
                    <p className="text-sm text-muted">
                      {stamp.country} · {stamp.year}
                      {stamp.album ? ` · ${stamp.album.name}` : ''}
                    </p>
                  </div>
                  {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
                  <Segmented
                    value={tab}
                    onChange={setTab}
                    options={[
                      { value: 'histoire', label: 'Histoire' },
                      { value: 'fiche', label: 'Fiche technique' },
                    ]}
                  />
                  {tab === 'histoire' ? (
                    <div className="space-y-4">
                      <p className="font-serif text-[15px] leading-relaxed text-[#e9e3d5] first-letter:float-left first-letter:mr-1.5 first-letter:text-5xl first-letter:font-bold first-letter:leading-none first-letter:text-gold">
                        {stamp.history}
                      </p>
                      {stamp.funFact && (
                        <aside className="rounded-2xl border border-gold/50 bg-gold/10 p-3 text-sm">
                          <p className="mb-1 font-bold text-gold">💡 Le saviez-vous ?</p>
                          <p className="text-[#efe7d4]">{stamp.funFact}</p>
                        </aside>
                      )}
                      <p className="text-xs italic text-muted">Source : {stamp.source}</p>
                      {stamp.imageSource && (
                        <p className="text-[11px] text-muted">
                          Image : {stamp.imageAuthor} ·{' '}
                          <a href={stamp.imageSource} target="_blank" rel="noreferrer" className="underline">
                            {stamp.imageLicense}, Wikimedia Commons
                          </a>
                        </p>
                      )}
                    </div>
                  ) : (
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <Info label={stamp.coteEstimated ? 'Cote estimée (âge)' : 'Cote indicative'} value={`${stamp.coteEstimated ? '≈ ' : ''}${formatEur(stamp.coteEur)}`} />
                      <Info label="Tirage" value={stamp.tirage ? `${formatInt(stamp.tirage)} ex.` : 'Inconnu'} />
                      <Info label="Année" value={String(stamp.year)} />
                      <Info label="Valeur faciale" value={stamp.faceValue} />
                      <Info label="Dessinateur / graveur" value={stamp.designer ?? 'Non attribué'} wide />
                      <Info label="Impression" value={stamp.printing ?? '—'} wide />
                      {stamp.catalogRef && <Info label="Référence catalogue" value={stamp.catalogRef} wide />}
                      <Info label="Thèmes" value={stamp.themes.join(' · ')} wide />
                    </dl>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Info({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`rounded-xl border border-line bg-panel p-3 ${wide ? 'col-span-2' : ''}`}>
      <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="font-serif text-white">{value}</dd>
    </div>
  );
}

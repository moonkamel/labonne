const PACK_STYLE: Record<string, { from: string; to: string; icon: string }> = {
  'france-classiques': { from: '#2c4ea3', to: '#b8283b', icon: '🇫🇷' },
  'outre-mer': { from: '#0f7a74', to: '#1d3f8a', icon: '🌴' },
  monde: { from: '#1d5a8a', to: '#0f2a4a', icon: '🌍' },
  pionniers: { from: '#5b3d1f', to: '#1d1610', icon: '📜' },
  'thematique-arts': { from: '#7a2f8f', to: '#2a1240', icon: '🎨' },
  'thematique-nature': { from: '#2f7a3f', to: '#11331c', icon: '🌿' },
};

/** Paquet de booster scellé, en aluminium coloré. */
export function BoosterPack({ name, slug, large }: { name: string; slug: string; large?: boolean }) {
  const s = PACK_STYLE[slug] ?? PACK_STYLE.monde;
  return (
    <div
      className={`relative flex flex-col items-center justify-between overflow-hidden rounded-xl border-2 border-gold/80 text-center shadow-[0_15px_35px_-10px_rgba(0,0,0,.8)] ${large ? 'h-80 w-56 p-5' : 'h-36 w-24 p-2'}`}
      style={{ background: `linear-gradient(160deg, ${s.from}, ${s.to})` }}
    >
      <div className="absolute inset-x-0 top-0 h-3 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.35)_0_4px,transparent_4px_8px)]" />
      <div className="absolute inset-x-0 bottom-0 h-3 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.35)_0_4px,transparent_4px_8px)]" />
      <div className="shine absolute inset-0" />
      <span className={`mt-2 font-serif font-bold tracking-widest text-gold ${large ? 'text-sm' : 'text-[8px]'}`}>TIMBRES MASTERS</span>
      <span className={large ? 'text-7xl' : 'text-3xl'}>{s.icon}</span>
      <span className={`mb-2 font-serif font-bold leading-tight text-white ${large ? 'text-lg' : 'text-[9px]'}`}>{name.replace('Booster ', '')}</span>
    </div>
  );
}

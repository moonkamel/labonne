const PACK_STYLE: Record<string, { a: string; b: string; c: string; icon: string }> = {
  'france-classiques': { a: '#2448ff', b: '#ff2d6f', c: '#ffffff', icon: '🇫🇷' },
  'outre-mer': { a: '#00c2b8', b: '#2a4dff', c: '#b6fff6', icon: '🌴' },
  monde: { a: '#1f8bff', b: '#7a2cff', c: '#9fe6ff', icon: '🌍' },
  pionniers: { a: '#ff9a3d', b: '#8a2b0f', c: '#ffe2a8', icon: '📜' },
  'thematique-arts': { a: '#ff3dc1', b: '#5a1cff', c: '#ffc6f0', icon: '🎨' },
  'thematique-nature': { a: '#23e07a', b: '#0b6b5a', c: '#c9ffe0', icon: '🌿' },
  'region-europe': { a: '#3d7bff', b: '#3d1a9e', c: '#d6e4ff', icon: '🏰' },
  'region-afrique': { a: '#ffb800', b: '#c2410c', c: '#fff0b8', icon: '🦁' },
  'region-asie': { a: '#ff3d6e', b: '#7a1fa2', c: '#ffd6e2', icon: '🏯' },
  'region-ameriques': { a: '#00d68f', b: '#0b6e8a', c: '#d9ffe9', icon: '🗽' },
  'region-oceanie': { a: '#2de2e6', b: '#1d4ed8', c: '#d6fbff', icon: '🏝️' },
};

export function packColors(slug: string) {
  return PACK_STYLE[slug] ?? PACK_STYLE.monde;
}

interface Props {
  name: string;
  slug: string;
  large?: boolean;
  /** Pour l'animation de déchirure : n'afficher que le rabat ou que le corps. */
  part?: 'top' | 'body';
}

/** Paquet de booster scellé : aluminium holographique, bords sertis, logo du jeu. */
export function BoosterPack({ name, slug, large, part }: Props) {
  const s = packColors(slug);
  const clip = part === 'top' ? 'polygon(0 0, 100% 0, 100% 17%, 0 17%)' : part === 'body' ? 'polygon(0 17%, 100% 17%, 100% 100%, 0 100%)' : undefined;
  return (
    <div
      className={`relative flex select-none flex-col items-center justify-between overflow-hidden text-center ${large ? 'h-[340px] w-[230px] rounded-[18px] p-5' : 'h-36 w-24 rounded-xl p-2'}`}
      style={{
        clipPath: clip,
        background: `linear-gradient(155deg, ${s.a}, ${s.b})`,
        boxShadow: `0 20px 45px -12px ${s.b}cc, inset 0 0 0 2px rgba(255,255,255,.35), inset 0 0 30px rgba(255,255,255,.15)`,
      }}
    >
      {/* reflets holographiques */}
      <div className="pointer-events-none absolute inset-0 opacity-60 mix-blend-overlay" style={{ background: 'repeating-linear-gradient(120deg, rgba(255,255,255,.0) 0 14px, rgba(255,255,255,.35) 14px 16px)' }} />
      <div className="shine pointer-events-none absolute inset-0" />
      {/* bords sertis */}
      <div className={`absolute inset-x-0 top-0 ${large ? 'h-5' : 'h-2.5'} bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.45)_0_3px,rgba(0,0,0,.15)_3px_6px)]`} />
      <div className={`absolute inset-x-0 bottom-0 ${large ? 'h-5' : 'h-2.5'} bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.45)_0_3px,rgba(0,0,0,.15)_3px_6px)]`} />
      {/* ligne de déchirure */}
      {large && <div className="absolute inset-x-3 top-[17%] border-t-2 border-dashed border-white/50" />}

      <span className={`relative mt-3 font-serif font-black uppercase leading-none tracking-wider text-white drop-shadow ${large ? 'text-[13px]' : 'text-[7px]'}`}>
        Phila<span style={{ color: s.c }}>dex</span>
      </span>
      <span
        className={`relative grid place-items-center rounded-full ${large ? 'h-28 w-28 text-6xl' : 'h-12 w-12 text-2xl'}`}
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,.35), rgba(255,255,255,.05) 70%)', boxShadow: `0 0 30px ${s.c}88` }}
      >
        {s.icon}
      </span>
      <span className="relative mb-3 flex flex-col items-center">
        <span className={`font-serif font-bold leading-tight text-white drop-shadow ${large ? 'text-lg' : 'text-[8px]'}`}>{name.replace('Booster ', '')}</span>
        {large && <span className="mt-1 rounded-full bg-black/30 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.25em] text-white/90">5 cartes</span>}
      </span>
    </div>
  );
}

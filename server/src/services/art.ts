import type { Stamp } from '@prisma/client';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function hash(str: string): number {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = c((n >> 16) & 255), g = c((n >> 8) & 255), b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Motif central stylisé choisi selon le thème principal du timbre. */
function motif(themes: string[], color: string, light: string): string {
  const t = themes.join(' ');
  if (/Faune|Nature/.test(t))
    return `<path d="M60 112c-18 0-30-14-30-30 0-20 18-34 30-50 12 16 30 30 30 50 0 16-12 30-30 30z" fill="${light}" stroke="${color}" stroke-width="3"/><path d="M60 112V58M60 80l-12-10M60 90l13-11" stroke="${color}" stroke-width="3" fill="none"/>`;
  if (/Fleurs/.test(t))
    return `<g transform="translate(60 78)">${[0, 72, 144, 216, 288].map((r) => `<ellipse rx="11" ry="24" cy="-20" transform="rotate(${r})" fill="${light}" stroke="${color}" stroke-width="2.5"/>`).join('')}<circle r="10" fill="${color}"/></g>`;
  if (/Sports/.test(t))
    return `<g fill="none" stroke="${color}" stroke-width="4"><circle cx="36" cy="70" r="15"/><circle cx="60" cy="70" r="15"/><circle cx="84" cy="70" r="15"/><circle cx="48" cy="86" r="15"/><circle cx="72" cy="86" r="15"/></g>`;
  if (/Transports|Aviation|Marine/.test(t))
    return `<path d="M18 92h84l-12 16H30z" fill="${color}"/><path d="M58 36v54M58 40l30 44H58M54 46L32 84h22" fill="${light}" stroke="${color}" stroke-width="2.5"/><path d="M10 116q12-6 25 0t25 0 25 0 25 0" stroke="${color}" fill="none" stroke-width="2"/>`;
  if (/Monuments|Architecture/.test(t))
    return `<g fill="${light}" stroke="${color}" stroke-width="2.5"><rect x="18" y="56" width="84" height="48"/>${[0, 1, 2, 3].map((i) => `<path d="M${24 + i * 20} 104v-26a8 8 0 0 1 16 0v26"/>`).join('')}<path d="M14 56h92l-46-22z"/></g>`;
  if (/Héraldique/.test(t))
    return `<path d="M30 36h60v36c0 22-14 34-30 42-16-8-30-20-30-42z" fill="${light}" stroke="${color}" stroke-width="3"/><path d="M60 46v56M38 66h44" stroke="${color}" stroke-width="5"/>`;
  // Allégorie / portrait : profil en médaillon.
  return `<ellipse cx="60" cy="76" rx="34" ry="40" fill="${light}" stroke="${color}" stroke-width="3"/><path d="M70 104c-6-6-8-12-6-18-6 0-10-4-8-8l6-8c-2-10 2-24 14-26 8-2 14 6 12 16-2 6-4 10-2 16 2 8 6 14 10 18" fill="${color}" opacity=".85"/>`;
}

/** Génère une vignette de timbre dentelée en SVG (format 120×150). */
export function renderStampSvg(s: Pick<Stamp, 'slug' | 'name' | 'country' | 'year' | 'faceValue' | 'color' | 'themes' | 'rarity'>): string {
  const themes: string[] = JSON.parse(s.themes);
  const color = s.color;
  const light = shade(color, 0.42);
  const paper = '#f6f0e1';
  const h = hash(s.slug);
  const W = 120, H = 150, r = 4.2, step = 10;
  const perfs: string[] = [];
  for (let x = step / 2; x < W; x += step) perfs.push(`<circle cx="${x}" cy="0" r="${r}"/><circle cx="${x}" cy="${H}" r="${r}"/>`);
  for (let y = step / 2; y < H; y += step) perfs.push(`<circle cx="0" cy="${y}" r="${r}"/><circle cx="${W}" cy="${y}" r="${r}"/>`);
  const guilloche = Array.from({ length: 7 }, (_, i) => {
    const amp = 3 + ((h >> i) & 3);
    return `<path d="M12 ${30 + i * 14} q 12 -${amp} 24 0 t 24 0 t 24 0 t 24 0" fill="none" stroke="${light}" stroke-width="1" opacity=".55"/>`;
  }).join('');
  const country = s.country.length > 22 ? s.country.slice(0, 21) + '…' : s.country;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}">
  <defs><mask id="perf"><rect width="${W}" height="${H}" fill="#fff"/><g fill="#000">${perfs.join('')}</g></mask></defs>
  <title>${esc(s.name)}</title>
  <g mask="url(#perf)">
    <rect width="${W}" height="${H}" fill="${paper}"/>
    <rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="${shade(color, 0.55)}" stroke="${color}" stroke-width="2.5"/>
    ${guilloche}
    <rect x="12" y="12" width="${W - 24}" height="16" fill="${color}"/>
    <text x="${W / 2}" y="23.5" font-family="Georgia, serif" font-size="8.5" fill="${paper}" text-anchor="middle" letter-spacing=".6">${esc(country.toUpperCase())}</text>
    <g transform="translate(0 2)">${motif(themes, color, light)}</g>
    <rect x="12" y="${H - 30}" width="${W - 24}" height="18" fill="${color}"/>
    <text x="18" y="${H - 17}" font-family="Georgia, serif" font-size="11" font-weight="bold" fill="${paper}">${esc(s.faceValue)}</text>
    <text x="${W - 18}" y="${H - 17.5}" font-family="Georgia, serif" font-size="9" fill="${paper}" text-anchor="end">${s.year}</text>
  </g>
</svg>`;
}

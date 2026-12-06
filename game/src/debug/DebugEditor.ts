import type { HotspotDef, Pt, SceneDef } from '../engine/types';
import type { RoomScene } from '../scenes/RoomScene';

type Mode = 'add' | 'move' | 'delete';
const GRAB = 20; // game px

/**
 * Debug editor (?debug=1): DOM overlay drawn over the game canvas.
 * Edits the live SceneDef (walk area, holes, hotspots, approach points, spawn) and exports it as JSON.
 */
export class DebugEditor {
  private overlay = document.createElement('canvas');
  private bar = document.createElement('div');
  private layerSel = document.createElement('select');
  private output = document.createElement('div');
  private mode: Mode = 'add';
  private editing = true;
  private dragIndex = -1;

  constructor(private room: RoomScene) {
    this.buildBar();
    Object.assign(this.overlay.style, { position: 'fixed', zIndex: '15', touchAction: 'none' });
    document.body.append(this.overlay, this.bar, this.output);
    this.overlay.addEventListener('pointerdown', (e) => this.onDown(e));
    this.overlay.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', () => this.onUp());
    window.addEventListener('resize', () => this.draw());
    this.room.editing = true;
    this.refreshLayers('walk');
    const loop = () => { this.draw(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  private get scene(): SceneDef { return this.room.currentScene(); }

  // ---------- toolbar ----------
  private buildBar(): void {
    Object.assign(this.bar.style, {
      position: 'fixed', top: '0', left: '0', right: '0', zIndex: '20', display: 'flex', flexWrap: 'wrap', gap: '4px',
      padding: '4px', background: 'rgba(5,7,12,0.85)', font: '13px sans-serif', color: '#ddd', alignItems: 'center',
    });
    const btn = (label: string, onClick: () => void, attrs: Record<string, string> = {}) => {
      const b = document.createElement('button');
      b.textContent = label;
      Object.assign(b.style, { minHeight: '36px', minWidth: '40px', padding: '0 8px', background: '#1a2232', color: '#ddd', border: '1px solid #445', borderRadius: '4px', font: 'inherit' });
      for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
      b.addEventListener('click', onClick);
      this.bar.append(b);
      return b;
    };
    const toggle = btn('Tester', () => {
      this.editing = !this.editing;
      this.room.editing = this.editing;
      toggle.textContent = this.editing ? 'Tester' : 'Éditer';
      this.overlay.style.pointerEvents = this.editing ? 'auto' : 'none';
    });
    this.layerSel.id = 'dbg-layer';
    Object.assign(this.layerSel.style, { minHeight: '36px', background: '#1a2232', color: '#ddd', font: 'inherit' });
    this.bar.append(this.layerSel);
    const modes: [Mode, string][] = [['add', 'Ajouter'], ['move', 'Déplacer'], ['delete', 'Supprimer']];
    const modeBtns = modes.map(([m, label]) => btn(label, () => { this.mode = m; paint(); }, { 'data-mode': m }));
    const paint = () => modeBtns.forEach((b, i) => { b.style.borderColor = modes[i][0] === this.mode ? '#d9b36c' : '#445'; });
    paint();
    btn('+ Trou', () => {
      const w = this.ensureWalk();
      w.holes.push([]);
      this.refreshLayers(`hole:${w.holes.length - 1}`);
    });
    btn('+ Hotspot', () => {
      const id = window.prompt('Identifiant du hotspot ?');
      if (!id || this.scene.hotspots.some((h) => h.id === id)) return;
      this.scene.hotspots.push({ id, name: id, polygon: [], look: [], use: [] });
      this.refreshLayers(`hs:${id}`);
    });
    btn('Exporter', () => this.export(), { id: 'dbg-export' });
  }

  private refreshLayers(select?: string): void {
    const sc = this.scene;
    const opts: [string, string][] = [['walk', 'Zone marchable'], ['spawn', 'Apparition']];
    sc.walk?.holes.forEach((_, i) => opts.push([`hole:${i}`, `Trou ${i + 1}`]));
    for (const h of sc.hotspots) {
      opts.push([`hs:${h.id}`, `Hotspot ${h.id}`]);
      opts.push([`ap:${h.id}`, `Approche ${h.id}`]);
    }
    const current = select ?? this.layerSel.value;
    this.layerSel.innerHTML = '';
    for (const [v, label] of opts) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = label;
      this.layerSel.append(o);
    }
    this.layerSel.value = opts.some(([v]) => v === current) ? current : 'walk';
  }

  // ---------- layer access ----------
  private ensureWalk() {
    if (!this.scene.walk) this.scene.walk = { polygon: [], holes: [] };
    return this.scene.walk;
  }

  private hotspot(id: string): HotspotDef | undefined { return this.scene.hotspots.find((h) => h.id === id); }

  /** The polygon being edited, or null when the layer is a single point. */
  private polygon(): Pt[] | null {
    const [kind, id] = this.layerSel.value.split(':');
    if (kind === 'walk') return this.ensureWalk().polygon;
    if (kind === 'hole') return this.ensureWalk().holes[Number(id)] ?? null;
    if (kind === 'hs') return this.hotspot(id)?.polygon ?? null;
    return null;
  }

  private setPoint(p: Pt): void {
    const [kind, id] = this.layerSel.value.split(':');
    if (kind === 'spawn') this.scene.spawn = p;
    if (kind === 'ap') { const h = this.hotspot(id); if (h) h.approach = p; }
  }

  // ---------- pointer ----------
  private toGame(e: PointerEvent): Pt {
    const r = this.canvasRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 640), Math.round(((e.clientY - r.top) / r.height) * 400)];
  }

  private nearest(poly: Pt[], p: Pt): number {
    let best = -1;
    let bestD = GRAB;
    poly.forEach((v, i) => { const d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d <= bestD) { bestD = d; best = i; } });
    return best;
  }

  private onDown(e: PointerEvent): void {
    if (!this.editing) return;
    e.preventDefault();
    const p = this.toGame(e);
    const poly = this.polygon();
    if (!poly) { this.setPoint(p); this.changed(); return; }
    if (this.mode === 'add') { insertVertex(poly, p); this.changed(); }
    else if (this.mode === 'delete') { const i = this.nearest(poly, p); if (i >= 0) { poly.splice(i, 1); this.changed(); } }
    else this.dragIndex = this.nearest(poly, p);
  }

  private onMove(e: PointerEvent): void {
    const poly = this.polygon();
    if (this.dragIndex < 0 || !poly) return;
    poly[this.dragIndex] = this.toGame(e);
  }

  private onUp(): void {
    if (this.dragIndex >= 0) { this.dragIndex = -1; this.changed(); }
  }

  private changed(): void { this.room.redrawScene(); }

  // ---------- export ----------
  private export(): void {
    const json = JSON.stringify(this.scene, null, 2);
    navigator.clipboard?.writeText(json).catch(() => undefined);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `${this.scene.id}.json`;
    a.click();
    this.output.innerHTML = '';
    Object.assign(this.output.style, { position: 'fixed', inset: '48px 8px 8px 8px', zIndex: '30', display: 'flex', flexDirection: 'column', gap: '4px' });
    const ta = document.createElement('textarea');
    ta.id = 'dbg-output';
    ta.value = json;
    Object.assign(ta.style, { flex: '1', font: '11px monospace', background: '#05070c', color: '#cfc' });
    const close = document.createElement('button');
    close.textContent = 'Fermer';
    Object.assign(close.style, { minHeight: '40px' });
    close.addEventListener('click', () => { this.output.innerHTML = ''; this.output.style.display = 'none'; });
    this.output.append(ta, close);
    ta.select();
  }

  // ---------- drawing ----------
  private canvasRect(): DOMRect {
    const c = document.querySelector('#game canvas') as HTMLCanvasElement | null;
    return c ? c.getBoundingClientRect() : new DOMRect(0, 0, 640, 400);
  }

  private draw(): void {
    const r = this.canvasRect();
    const dpr = window.devicePixelRatio || 1;
    Object.assign(this.overlay.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const w = Math.round(r.width * dpr);
    const h = Math.round(r.height * dpr);
    if (this.overlay.width !== w || this.overlay.height !== h) { this.overlay.width = w; this.overlay.height = h; }
    const ctx = this.overlay.getContext('2d')!;
    ctx.setTransform(w / 640, 0, 0, h / 400, 0, 0);
    ctx.clearRect(0, 0, 640, 400);
    if (!this.editing) return;
    const sc = this.scene;
    const sel = this.polygon();
    const stroke = (poly: Pt[], color: string) => {
      if (!poly.length) return;
      const active = poly === sel;
      ctx.strokeStyle = color;
      ctx.lineWidth = active ? 2 : 1;
      ctx.beginPath();
      poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      if (active) { ctx.fillStyle = color; for (const [x, y] of poly) ctx.fillRect(x - 3, y - 3, 6, 6); }
    };
    if (sc.walk) {
      stroke(sc.walk.polygon, '#3f3');
      sc.walk.holes.forEach((hole) => stroke(hole, '#f44'));
    }
    for (const hs of sc.hotspots) {
      stroke(hs.polygon, '#fd3');
      if (hs.approach) { ctx.fillStyle = '#3ff'; ctx.fillRect(hs.approach[0] - 2, hs.approach[1] - 2, 4, 4); }
    }
    ctx.fillStyle = '#f3f';
    ctx.fillRect(sc.spawn[0] - 3, sc.spawn[1] - 3, 6, 6);
  }
}

/** Inserts p into poly after the vertex whose outgoing edge is closest to p. */
export function insertVertex(poly: Pt[], p: Pt): void {
  if (poly.length < 3) { poly.push(p); return; }
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
    if (d < bestD) { bestD = d; best = i; }
  }
  poly.splice(best + 1, 0, p);
}

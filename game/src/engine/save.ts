import type { GameState } from './state';

export const SAVE_KEY = 'lepuits-save-v1';

export function saveGame(s: GameState, storage: Storage = localStorage): void {
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* quota / private mode: ignore */ }
}

function isPt(v: unknown): boolean {
  return Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number');
}

export function loadGame(storage: Storage = localStorage): GameState | null {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.version !== 1 || typeof s.scene !== 'string') return null;
    if (!(s.pos === null || isPt(s.pos))) return null;
    if (!s.flags || typeof s.flags !== 'object') return null;
    if (!Array.isArray(s.inventory) || !s.inventory.every((i: unknown) => typeof i === 'string')) return null;
    return s as GameState;
  } catch {
    return null;
  }
}

export function clearSave(storage: Storage = localStorage): void {
  try { storage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}

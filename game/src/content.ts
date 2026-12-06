import type { CutsceneDef, DialogueDef, GameContent, GameDef, ItemDef, ComboDef, SceneDef } from './engine/types';
import game from '../data/game.json';
import items from '../data/items.json';

const sceneFiles = import.meta.glob('../data/scenes/*.json', { eager: true, import: 'default' });
const cutsceneFiles = import.meta.glob('../data/cutscenes/*.json', { eager: true, import: 'default' });
const dialogueFiles = import.meta.glob('../data/dialogues/*.json', { eager: true, import: 'default' });

const byId = <T extends { id: string }>(files: Record<string, unknown>): Record<string, T> =>
  Object.fromEntries(Object.values(files).map((v) => [(v as T).id, v as T]));

export const content: GameContent = {
  game: game as unknown as GameDef,
  items: (items as unknown as { items: ItemDef[] }).items,
  combos: (items as unknown as { combos: ComboDef[] }).combos,
  scenes: byId<SceneDef>(sceneFiles),
  dialogues: byId<DialogueDef>(dialogueFiles),
  cutscenes: byId<CutsceneDef>(cutsceneFiles),
};

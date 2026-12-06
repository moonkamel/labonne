export type Pt = [number, number];
/** "flag" | "!flag" | "has:item" | "!has:item" */
export type Cond = string;

export type Effect =
  | { say: string; by?: string }
  | { set: string; value?: boolean | number }
  | { give: string }
  | { take: string }
  | { dialogue: string }
  | { goto: string }
  | { walk: Pt };

export interface Reaction { if?: Cond[]; do: Effect[] }

export interface HotspotDef {
  id: string;
  name: string;
  polygon: Pt[];
  approach?: Pt;
  if?: Cond[];
  draw?: string;
  look: Reaction[];
  use: Reaction[];
  useItem?: Record<string, Reaction[]>;
}

export interface ActorDef {
  id: string; name: string; color: string; textColor: string;
  /** Feet position; `h` is the drawn height (the sprite keeps its proportions). */
  x: number; y: number; w: number; h: number;
  /** Drawing of the character, path relative to public/. Without it a placeholder shape is drawn. */
  sprite?: string;
  flip?: boolean;
}

export interface WalkArea { polygon: Pt[]; holes: Pt[][] }

export interface SceneScale { yFar: number; sFar: number; yNear: number; sNear: number }

export interface SceneDef {
  id: string;
  name: string;
  background: string;
  /** Painted background, path relative to public/ (e.g. "images/cantina.jpg"), drawn at 640×336. */
  image?: string;
  shapes: { color: string; points: Pt[] }[];
  walk: WalkArea | null;
  scale: SceneScale;
  spawn: Pt;
  actors: ActorDef[];
  hotspots: HotspotDef[];
  onEnter?: Reaction[];
  /**
   * Parts of the background image drawn in front of characters standing behind them
   * (feet above `y`), e.g. the front of a counter or a bench.
   */
  occluders?: { polygon: Pt[]; y: number }[];
  /** Permanent centred text (e.g. end screen). */
  caption?: string;
}

export interface ItemDef { id: string; name: string; color: string; look: Reaction[] }
export interface ComboDef { a: string; b: string; do: Effect[] }
export interface DialogueTopic { id: string; label: string; if?: Cond[]; do: Effect[]; end?: boolean }
export interface DialogueDef { id: string; actor: string; greeting: Effect[]; topics: DialogueTopic[] }

export interface GameTexts { cantDo: string; cantCombine: string; cantReach: string; rotate: string; newGame: string; menu: string; confirmNew: string }

export interface GameDef {
  startScene: string;
  initialFlags: Record<string, boolean | number>;
  player: {
    name: string; color: string; textColor: string; width: number; height: number; speed: number;
    /** Drawings of the hero, paths relative to public/. Without them a placeholder shape is drawn. */
    sprites?: { front: string; side: string; back: string };
  };
  texts: GameTexts;
}

export interface GameContent {
  game: GameDef;
  items: ItemDef[];
  combos: ComboDef[];
  scenes: Record<string, SceneDef>;
  dialogues: Record<string, DialogueDef>;
}

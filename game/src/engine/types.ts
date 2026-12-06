export type Pt = [number, number];
/** "flag" | "!flag" | "has:item" | "!has:item" | "flag==3" | "!flag==3" */
export type Cond = string;

export type Effect =
  | { say: string; by?: string }
  | { set: string; value?: boolean | number }
  | { give: string }
  | { take: string }
  | { dialogue: string }
  | { goto: string }
  | { walk: Pt }
  /** Plays a cutscene (e.g. a flashback) then gives the room back. */
  | { cutscene: string };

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
  /** Loop played while nobody interacts with the character (frames in one row, figure 300 px tall); `rest` is the frame held during an interaction. */
  idle?: { sheet: string; frameWidth: number; frameHeight: number; frames: number; fps: number; pingpong?: boolean; rest?: number };
  /** Other places the actor stands once conditions hold (first match wins), e.g. after a distraction. */
  alt?: { if: Cond[]; x: number; y: number }[];
  /** The actor is only in the room while these conditions hold (e.g. gone once she has left). */
  if?: Cond[];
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
  /**
   * Pictures laid on the background while their conditions hold (an open locker, a lamp switched off,
   * the symbol shown by a lock ring): top-left x, y and size in room pixels; `depth` defaults to just above the background.
   */
  props?: PropDef[];
  /** Ambient animations drawn over the background (rain, lights, smoke, diodes). */
  ambient?: AmbientDef[];
  /** Graded hints, one per puzzle thread (see engine/hints). */
  hints?: HintDef[];
}

export interface PropDef { image: string; x: number; y: number; w: number; h: number; depth?: number; if?: Cond[] }

/** A puzzle thread for the help button: solved once all `solved` conditions hold; three texts from a nudge to almost the answer. */
export interface HintDef { id: string; solved: Cond[]; texts: [string, string, string]; if?: Cond[] }

/**
 * - rain: falling streaks clipped to `polygon` (e.g. a window).
 * - glow: additive halo of radius `r` whose intensity flickers by `flicker` (0..1).
 * - smoke: thin wisps rising from (x, y).
 * - blink: small light switched on `duty` of each `period` ms.
 */
export type AmbientDef = ({ if?: Cond[] }) & (
  | { type: 'rain'; polygon: Pt[]; density?: number; color?: string }
  | { type: 'glow'; x: number; y: number; r: number; color: string; flicker?: number; depth?: number }
  | { type: 'smoke'; x: number; y: number; color?: string }
  | { type: 'blink'; x: number; y: number; r: number; color: string; period: number; duty?: number; depth?: number });

/** `icon`: picture drawn in the inventory slot (path relative to public/), else a square of `color`. */
export interface ItemDef { id: string; name: string; color: string; icon?: string; look: Reaction[] }
export interface ComboDef { a: string; b: string; do: Effect[] }
export interface DialogueTopic { id: string; label: string; if?: Cond[]; do: Effect[]; end?: boolean }
export interface DialogueDef { id: string; actor: string; greeting: Effect[]; topics: DialogueTopic[] }

export interface GameTexts { cantDo: string; cantCombine: string; cantReach: string; rotate: string; newGame: string; menu: string; confirmNew: string; tapToStart?: string; skip?: string; loading?: string; noHint?: string }

export interface GameDef {
  startScene: string;
  initialFlags: Record<string, boolean | number>;
  player: {
    name: string; color: string; textColor: string; width: number; height: number; speed: number;
    /** Drawings of the hero, paths relative to public/. Without them a placeholder shape is drawn. */
    sprites?: { front: string; side: string; back: string };
    /** Walk cycles per view (sprite sheet in one row); views without one keep a light bob. */
    walk?: Partial<Record<'front' | 'side' | 'back', WalkAnim>>;
  };
  texts: GameTexts;
  /** Cutscene played before the first room of a new game. */
  intro?: string;
}

export interface GameContent {
  game: GameDef;
  items: ItemDef[];
  combos: ComboDef[];
  scenes: Record<string, SceneDef>;
  dialogues: Record<string, DialogueDef>;
  cutscenes?: Record<string, CutsceneDef>;
}

/** A walk cycle: `frames` images of `frameWidth`×`frameHeight` in one row, feet on the bottom edge. */
export interface WalkAnim { sheet: string; frameWidth: number; frameHeight: number; frames: number; cycle: number }

/** Camera framing of a cutscene shot: zoom 1 = image covers the view; x, y = focus point in 0..1 of the image. */
export interface CutCam { zoom: number; x: number; y: number }

/** One shot: a still (moved by the engine camera) or a video clip (held on its last image if shorter). */
export interface CutShot {
  image?: string;
  video?: string;
  duration: number;
  camera?: { from: CutCam; to: CutCam };
  /** Rain streaks over the frame. */
  rain?: boolean;
  /** Light flicker amount (0..1) applied to the whole frame. */
  flicker?: number;
  /** Camera shake intensity (fraction of the view). */
  shake?: number;
  /** Pulsing halos drawn over the image (image coordinates, 0..1). */
  glows?: { x: number; y: number; r: number; color: string; flicker?: number; until?: number }[];
  /** The picture darkens from `at` (ms in the shot), e.g. a light switched off. */
  dim?: { at: number; amount: number };
  /** Fade from black at the start / to black at the end, in ms. */
  fadeIn?: number;
  fadeOut?: number;
  /** Colour of the fades (default black), e.g. white for a memory. */
  fadeColor?: string;
  /** 'memory': warm, faded picture with a vignette (flashbacks). */
  tone?: 'memory';
}

export interface CutCue {
  /** Time from the start of the cutscene, in ms. */
  at: number;
  say?: { by: string; text: string; dur: number; audio?: string };
  /** Plays a sound (path relative to public/). */
  sound?: string;
  loop?: boolean;
  volume?: number;
  /** Fade-out time in ms when stopping. */
  fade?: number;
  /** Stops a sound started earlier. */
  stop?: string;
}

export interface CutsceneDef {
  id: string;
  speakers: Record<string, { name: string; color: string }>;
  shots: CutShot[];
  cues: CutCue[];
}

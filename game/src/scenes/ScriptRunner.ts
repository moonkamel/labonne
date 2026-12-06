import type { Effect, Pt } from '../engine/types';

/** What the runner needs from the scene. Keeps the effect sequencing out of RoomScene. */
export interface ScriptHost {
  say(text: string, by: string | undefined): Promise<void>;
  applyState(e: Effect): void;
  walkTo(p: Pt): Promise<boolean>;
  gotoScene(id: string): Promise<void>;
  runDialogue(id: string): Promise<void>;
  playCutscene(id: string): Promise<void>;
}

/** Runs effects one after the other. Stops after a scene change. */
export async function runScript(host: ScriptHost, effects: Effect[]): Promise<void> {
  for (const e of effects) {
    if ('say' in e) await host.say(e.say, e.by);
    else if ('set' in e || 'give' in e || 'take' in e) host.applyState(e);
    else if ('walk' in e) await host.walkTo(e.walk);
    else if ('dialogue' in e) await host.runDialogue(e.dialogue);
    else if ('cutscene' in e) await host.playCutscene(e.cutscene);
    else if ('goto' in e) { await host.gotoScene(e.goto); return; }
  }
}

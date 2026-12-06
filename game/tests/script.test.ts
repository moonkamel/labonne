import { describe, test, expect } from 'vitest';
import { runScript, type ScriptHost } from '../src/scenes/ScriptRunner';

describe('runScript', () => {
  test('runScript attend la cinématique avant la suite', async () => {
    const calls: string[] = [];
    let release!: () => void;
    const host: ScriptHost = {
      say: async (t) => { calls.push('say:' + t); },
      applyState: () => {},
      walkTo: async () => true,
      gotoScene: async () => {},
      runDialogue: async () => {},
      playCutscene: (id) => { calls.push('cutscene:' + id); return new Promise<void>((r) => { release = r; }); },
    };
    const done = runScript(host, [{ cutscene: 'a' }, { say: 'x' }]);
    await new Promise((r) => setTimeout(r, 10));
    expect(calls).toEqual(['cutscene:a']);
    release();
    await done;
    expect(calls).toEqual(['cutscene:a', 'say:x']);
  });
});

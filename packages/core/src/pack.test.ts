import { describe, expect, it } from 'vitest';
import { defineGamePack, findMode } from './pack.ts';
import { testPack, testPackInput } from './test-pack.ts';

describe('defineGamePack', () => {
  it('accepts a valid pack and keeps its checks', () => {
    const check = { id: 'noop', run: () => [] };
    const pack = defineGamePack({ ...testPackInput, checks: [check] });
    expect(pack.id).toBe('test-game');
    expect(pack.checks).toEqual([check]);
  });

  it('defaults to no checks', () => {
    expect(testPack.checks).toEqual([]);
  });

  it('rejects an id that is not a lowercase slug', () => {
    expect(() => defineGamePack({ ...testPackInput, id: 'Test Game' })).toThrow(/id: Use lowercase words/);
  });

  it('rejects a default mode that does not exist', () => {
    expect(() => defineGamePack({ ...testPackInput, defaultMode: 'tower' })).toThrow(/defaultMode/);
  });

  it('rejects duplicate mode ids', () => {
    const modes = [...testPackInput.modes, { id: 'arena', name: 'Arena again', teamSize: 2 }];
    expect(() => defineGamePack({ ...testPackInput, modes })).toThrow(/Mode ids must be unique/);
  });

  it('rejects a source that is not https', () => {
    const sources = [{ name: 'Old wiki', url: 'http://example.org', license: 'CC BY-SA 4.0' }];
    expect(() => defineGamePack({ ...testPackInput, sources })).toThrow(/sources/);
  });

  it('rejects duplicate check ids', () => {
    const check = { id: 'same', run: () => [] };
    expect(() => defineGamePack({ ...testPackInput, checks: [check, check] })).toThrow(/duplicate check ids: same/);
  });
});

describe('findMode', () => {
  it('returns the default mode when none is asked for', () => {
    expect(findMode(testPack)?.id).toBe('arena');
  });

  it('returns undefined for an unknown mode', () => {
    expect(findMode(testPack, 'tower')).toBeUndefined();
  });
});

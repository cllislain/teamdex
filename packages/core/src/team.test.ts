import { describe, expect, it } from 'vitest';
import { defineGamePack } from './pack.ts';
import { validateTeam, type Team } from './team.ts';
import { testPack, testPackInput, testUnits } from './test-pack.ts';

const codes = (team: Team, pack = testPack) => validateTeam(pack, team, testUnits).map((i) => i.code);

describe('validateTeam', () => {
  it('passes a full, placed team with no issues', () => {
    const team: Team = {
      slots: [
        { unitId: 'ava-knight', position: { row: 0, col: 0 } },
        { unitId: 'bo-archer', position: { row: 0, col: 1 } },
        { unitId: 'cy-cleric', position: { row: 1, col: 0 } },
      ],
    };
    expect(validateTeam(testPack, team, testUnits)).toEqual([]);
  });

  it('reports an unknown mode and stops there', () => {
    expect(codes({ modeId: 'tower', slots: [{ unitId: 'nobody' }] })).toEqual(['unknown-mode']);
  });

  it('reports a unit that does not exist', () => {
    expect(codes({ modeId: 'raid', slots: [{ unitId: 'nobody' }] })).toEqual(['unknown-unit']);
  });

  it('reports a team larger than the mode allows', () => {
    const slots = ['ava-knight', 'bo-archer', 'cy-cleric', 'di-rogue'].map((unitId) => ({ unitId }));
    const issues = validateTeam(testPack, { modeId: 'raid', slots: [...slots, { unitId: 'ava-mage' }] }, testUnits);
    expect(issues.find((i) => i.code === 'too-many-units')?.message).toBe('Raid allows 4 units; this team has 5.');
  });

  it('reports the same unit twice', () => {
    expect(codes({ modeId: 'raid', slots: [{ unitId: 'bo-archer' }, { unitId: 'bo-archer' }] })).toEqual([
      'duplicate-unit',
    ]);
  });

  it('reports two units of the same group, naming the group', () => {
    const issues = validateTeam(
      testPack,
      { modeId: 'raid', slots: [{ unitId: 'ava-knight' }, { unitId: 'ava-mage' }] },
      testUnits,
    );
    expect(issues).toEqual([
      {
        code: 'duplicate-group',
        severity: 'error',
        message: 'Ava (Knight) and Ava (Mage) are the same hero; a team can have only one.',
        unitIds: ['ava-knight', 'ava-mage'],
      },
    ]);
  });

  it('allows two units of the same group when the pack permits it', () => {
    const pack = defineGamePack({ ...testPackInput, uniqueGroups: false });
    expect(codes({ modeId: 'raid', slots: [{ unitId: 'ava-knight' }, { unitId: 'ava-mage' }] }, pack)).toEqual([]);
  });

  it('warns about units without a tile on a battlefield mode', () => {
    const issues = validateTeam(testPack, { slots: [{ unitId: 'bo-archer' }] }, testUnits);
    expect(issues).toEqual([
      { code: 'unplaced', severity: 'warning', message: 'Bo (Archer) has no tile yet.', unitIds: ['bo-archer'] },
    ]);
  });

  it('does not ask for tiles in a mode without a battlefield', () => {
    expect(codes({ modeId: 'raid', slots: [{ unitId: 'bo-archer' }] })).toEqual([]);
  });

  it('reports a unit outside the battlefield, including non-integer tiles', () => {
    expect(codes({ slots: [{ unitId: 'bo-archer', position: { row: 2, col: 0 } }] })).toEqual(['off-battlefield']);
    expect(codes({ slots: [{ unitId: 'bo-archer', position: { row: -1, col: 0 } }] })).toEqual(['off-battlefield']);
    expect(codes({ slots: [{ unitId: 'bo-archer', position: { row: 0.5, col: 0 } }] })).toEqual(['off-battlefield']);
  });

  it('reports two units on the same tile', () => {
    const team: Team = {
      slots: [
        { unitId: 'bo-archer', position: { row: 1, col: 1 } },
        { unitId: 'cy-cleric', position: { row: 1, col: 1 } },
      ],
    };
    expect(validateTeam(testPack, team, testUnits).map((i) => i.message)).toEqual([
      'Bo (Archer) and Cy (Cleric) are on the same tile.',
    ]);
  });

  it("adds the pack's own check results after the built-in ones", () => {
    const pack = defineGamePack({
      ...testPackInput,
      checks: [
        {
          id: 'needs-healer',
          run: ({ team }) =>
            team.slots.some((s) => s.unitId === 'cy-cleric')
              ? []
              : [{ code: 'needs-healer', severity: 'warning', message: 'Bring a healer.', unitIds: [] }],
        },
      ],
    });
    expect(codes({ modeId: 'raid', slots: [{ unitId: 'bo-archer' }, { unitId: 'bo-archer' }] }, pack)).toEqual([
      'duplicate-unit',
      'needs-healer',
    ]);
  });
});

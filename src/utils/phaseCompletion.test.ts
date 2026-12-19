import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_PLAYOFF_SCORES, TEAMS } from '../data/initialData';
import {
  createEmptyGslScores,
  createEmptyMscKnockoutScores,
  createEmptyMSeriesKnockoutScores,
} from '../data/internationalData';
import type { GslGroupScores, IntlSeriesScore } from '../types/international';
import {
  buildDrawnTournamentPool,
  buildVariedInternationalPool,
  getIntlFormatMeta,
  resolveUnifiedIntlTournament,
} from './international';
import { autoCompleteIntlTournament, autoCompleteMplSeason, mulberry32, hashSeed } from './regionalSync';
import { createRandomizedEmptyMatchups } from './schedule';
import { computeStandings, resolvePlayoffsBracket } from './standings';
import { evaluateIntlTournamentCompletion, evaluateMplSplitCompletion } from './phaseCompletion';

interface TestIntlScores {
  groupA: GslGroupScores;
  groupB: GslGroupScores;
  rr: Record<string, IntlSeriesScore>;
  swiss: Record<string, IntlSeriesScore>;
  singleKo: Record<string, IntlSeriesScore>;
  doubleKo: Record<string, IntlSeriesScore>;
}

function createEmptyIntlScores(): TestIntlScores {
  return {
    groupA: createEmptyGslScores(),
    groupB: createEmptyGslScores(),
    rr: {},
    swiss: {},
    singleKo: createEmptyMscKnockoutScores(),
    doubleKo: createEmptyMSeriesKnockoutScores(),
  };
}

function makeEmptyMatchups(seed = 'test') {
  return createRandomizedEmptyMatchups(
    mulberry32(hashSeed(seed)),
    TEAMS.map((t) => t.id)
  );
}

test('MPL split cannot advance before all Regular Season and Playoff matches complete', () => {
  const emptyMatchups = makeEmptyMatchups('split-test');
  const emptyStandings = computeStandings(emptyMatchups, undefined, TEAMS, 'playin', 'bo3');
  const emptyBracket = resolvePlayoffsBracket(emptyStandings, EMPTY_PLAYOFF_SCORES, 'playin');

  const atStart = evaluateMplSplitCompletion({
    mplIdSeason: 0,
    idPlayed: 0,
    idTotal: 45,
    idBracket: emptyBracket,
    playoffFormat: 'playin',
    teamCount: TEAMS.length,
    nextTargetLabel: 'MSC S0',
  });
  assert.equal(atStart.canAdvance, false);
  assert.match(atStart.reason, /0\/45/);

  // Even if Grand Final is manually entered while Regular Season is unfinished, advancement stays blocked
  const fullSim = autoCompleteMplSeason({
    teams: TEAMS,
    matchups: emptyMatchups,
    playoffScores: EMPTY_PLAYOFF_SCORES,
    cycleSeed: 'test-split',
    playoffFormat: 'playin',
    seriesMode: 'bo3',
  });
  const fullStandings = computeStandings(fullSim.matchups, undefined, TEAMS, 'playin', 'bo3');
  const fullBracket = resolvePlayoffsBracket(fullStandings, fullSim.playoffScores, 'playin');

  const regIncomplete = evaluateMplSplitCompletion({
    mplIdSeason: 0,
    idPlayed: 44,
    idTotal: 45,
    idBracket: fullBracket,
    playoffFormat: 'playin',
    teamCount: TEAMS.length,
    nextTargetLabel: 'MSC S0',
  });
  assert.equal(regIncomplete.canAdvance, false);

  // Regular season complete, playoffs incomplete -> still blocked
  const partialPlayoffs = { ...fullSim.playoffScores, grand_final: { topScore: null, bottomScore: null } };
  const poIncompleteBracket = resolvePlayoffsBracket(fullStandings, partialPlayoffs, 'playin');
  const poIncomplete = evaluateMplSplitCompletion({
    mplIdSeason: 0,
    idPlayed: 45,
    idTotal: 45,
    idBracket: poIncompleteBracket,
    playoffFormat: 'playin',
    teamCount: TEAMS.length,
    nextTargetLabel: 'MSC S0',
  });
  assert.equal(poIncomplete.canAdvance, false);
  assert.match(poIncomplete.reason, /9\/10/);

  // Regular season complete + all playoffs complete -> unlocked!
  const ready = evaluateMplSplitCompletion({
    mplIdSeason: 0,
    idPlayed: 45,
    idTotal: 45,
    idBracket: fullBracket,
    playoffFormat: 'playin',
    teamCount: TEAMS.length,
    nextTargetLabel: 'MSC S0',
  });
  assert.equal(ready.canAdvance, true);
  assert.equal(ready.reason, '');
});

test('8-team Single Elim requires both Grand Final and 3rd Place before advancing', () => {
  const fullSim = autoCompleteMplSeason({
    teams: TEAMS,
    matchups: makeEmptyMatchups('se8-test'),
    playoffScores: EMPTY_PLAYOFF_SCORES,
    cycleSeed: 'test-se8',
    playoffFormat: 'single_elim_8',
    seriesMode: 'bo3',
  });
  const standings = computeStandings(fullSim.matchups, undefined, TEAMS, 'single_elim_8', 'bo3');

  const missingThird = resolvePlayoffsBracket(
    standings,
    { ...fullSim.playoffScores, third_place: { topScore: null, bottomScore: null } },
    'single_elim_8'
  );
  assert.equal(
    evaluateMplSplitCompletion({
      mplIdSeason: 3,
      idPlayed: 45,
      idTotal: 45,
      idBracket: missingThird,
      playoffFormat: 'single_elim_8',
      teamCount: TEAMS.length,
      nextTargetLabel: 'M1 World',
    }).canAdvance,
    false
  );

  const completeBracket = resolvePlayoffsBracket(standings, fullSim.playoffScores, 'single_elim_8');
  assert.equal(
    evaluateMplSplitCompletion({
      mplIdSeason: 3,
      idPlayed: 45,
      idTotal: 45,
      idBracket: completeBracket,
      playoffFormat: 'single_elim_8',
      teamCount: TEAMS.length,
      nextTargetLabel: 'M1 World',
    }).canAdvance,
    true
  );
});

test('MSC / M-Series cannot advance until Group Stage and all Knockout matches finish across 12/16/20/24 formats & 4/6/8/12 KO', () => {
  for (const format of [
    'rr2x6_ko4_single',
    'rr3x4_bo2_ko6_double',
    'gsl_single_elim',
    'rr4x4_bo2_single_elim',
    'swiss_double_elim',
    'swiss20_ko12_single',
    'rr4x6_bo2_ko12_single',
  ] as const) {
    const meta = getIntlFormatMeta(format);
    const editionKey = `gate:${format}`;
    const pool = buildVariedInternationalPool({
      tournament: 'msc',
      cycleYear: 0,
      editionKey,
      archivedMsc: [],
      archivedMSeries: [],
      targetTeamCount: meta.teamCount,
    });
    const gCount: 2 | 3 | 4 = meta.groupType === 'gsl' ? 2 : (meta.rrGroupCount ?? 4);
    const drawn = buildDrawnTournamentPool({
      nonCoreTeams: pool.nonCoreTeams,
      editionKey,
      targetTeamCount: meta.teamCount,
      groupCount: gCount,
    });
    const empty = createEmptyIntlScores();

    const check = (scores: ReturnType<typeof createEmptyIntlScores>) => {
      const unified = resolveUnifiedIntlTournament({
        format,
        editionKey,
        drawnGroups: drawn.groups,
        teams: drawn.teams,
        groupATeams: drawn.groups[0] ?? [],
        groupBTeams: drawn.groups[1] ?? [],
        groupAScores: scores.groupA,
        groupBScores: scores.groupB,
        rrScores: scores.rr,
        swissScores: scores.swiss,
        singleKoScores: scores.singleKo,
        doubleKoScores: scores.doubleKo,
        enableKoDraw: true,
      });

      return evaluateIntlTournamentCompletion({
        eventLabel: 'MSC S0',
        nextTargetLabel: 'MPL S1',
        groupType: meta.groupType,
        koType: meta.koType,
        koBracketType: meta.koBracketType,
        groupA: unified.groupA,
        groupB: unified.groupB,
        rr: unified.rr,
        swiss: unified.swiss,
        activeKoMatches: unified.activeKoMatches,
      });
    };

    assert.equal(check(empty).canAdvance, false, `${format} should be locked when empty`);

    const completed = autoCompleteIntlTournament({
      format,
      teams: drawn.teams,
      drawnGroups: drawn.groups,
      groupATeams: drawn.groups[0] ?? [],
      groupBTeams: drawn.groups[1] ?? [],
      groupAScores: empty.groupA,
      groupBScores: empty.groupB,
      rrScores: empty.rr,
      swissScores: empty.swiss,
      singleKoScores: empty.singleKo,
      doubleKoScores: empty.doubleKo,
      seedKey: editionKey,
      editionKey,
      enableKoDraw: true,
    });

    const missingGf = {
      groupA: completed.groupAScores,
      groupB: completed.groupBScores,
      rr: completed.rrScores,
      swiss: completed.swissScores,
      singleKo: { ...completed.singleKoScores, grand_final: { topScore: null, bottomScore: null } },
      doubleKo: { ...completed.doubleKoScores, grand_final: { topScore: null, bottomScore: null } },
    };
    assert.equal(check(missingGf).canAdvance, false, `${format} should be locked without Grand Final`);

    const full = {
      groupA: completed.groupAScores,
      groupB: completed.groupBScores,
      rr: completed.rrScores,
      swiss: completed.swissScores,
      singleKo: completed.singleKoScores,
      doubleKo: completed.doubleKoScores,
    };
    assert.equal(check(full).canAdvance, true, `${format} should unlock once every match completes`);
  }
});

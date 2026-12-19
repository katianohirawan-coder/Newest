import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateAnnualSeasonCalendar,
  isMscUnlocked,
  isMSeriesUnlocked,
  MSC_UNLOCK_MPL_SEASON,
  MSERIES_UNLOCK_MPL_SEASON,
  TIER_A_REGIONAL_QUALIFIERS,
} from './seasonCalendar';

test('annual calendar stays within 12-15 months, opens Jan-Feb, and includes Club Cup + ASEAN Cup', () => {
  assert.equal(MSC_UNLOCK_MPL_SEASON, 2);
  assert.equal(MSERIES_UNLOCK_MPL_SEASON, 4);
  assert.ok(TIER_A_REGIONAL_QUALIFIERS.length >= 9);

  const seenDurations = new Set<number>();
  for (let year = 0; year < 12; year++) {
    const cal = generateAnnualSeasonCalendar({
      cycleYear: year,
      oddIdSeason: year * 2,
      evenIdSeason: year * 2 + 1,
      phOddSeason: year * 2,
      phEvenSeason: year * 2 + 1,
      myOddSeason: year * 2,
      myEvenSeason: year * 2 + 1,
      mSeriesEdition: year + 1,
    });
    assert.ok(cal.totalMonths >= 12 && cal.totalMonths <= 15, `Year ${year} must be 12-15 months (got ${cal.totalMonths})`);
    seenDurations.add(cal.totalMonths);
    assert.equal(cal.slots[0].id, 'regional_s1');
    assert.equal(cal.slots[0].startMonth, 1);
    assert.equal(cal.slots[0].endMonth, 2);
    assert.ok(cal.slots.some((s) => s.id === 'club_cup' && s.active));
    assert.ok(cal.slots.some((s) => s.id === 'asean_games' && s.active));

    const msc = cal.slots.find((s) => s.id === 'msc')!;
    const mseries = cal.slots.find((s) => s.id === 'mseries')!;
    assert.equal(msc.active, isMscUnlocked(year * 2));
    assert.equal(mseries.active, isMSeriesUnlocked(year * 2 + 1));

    // Deterministic output for identical cycleYear
    const calRepeat = generateAnnualSeasonCalendar({
      cycleYear: year,
      oddIdSeason: year * 2,
      evenIdSeason: year * 2 + 1,
      phOddSeason: year * 2,
      phEvenSeason: year * 2 + 1,
      myOddSeason: year * 2,
      myEvenSeason: year * 2 + 1,
      mSeriesEdition: year + 1,
    });
    assert.equal(calRepeat.totalMonths, cal.totalMonths);
  }
  assert.ok(seenDurations.size >= 2, 'Randomized cycle durations should vary across years');
});

test('MSC unlocks strictly at MPL S2 and M-Series unlocks strictly at MPL S4', () => {
  assert.equal(isMscUnlocked(0), false);
  assert.equal(isMscUnlocked(1), false);
  assert.equal(isMscUnlocked(2), true);
  assert.equal(isMscUnlocked(3), true);

  assert.equal(isMSeriesUnlocked(0), false);
  assert.equal(isMSeriesUnlocked(2), false);
  assert.equal(isMSeriesUnlocked(3), false);
  assert.equal(isMSeriesUnlocked(4), true);
  assert.equal(isMSeriesUnlocked(5), true);
});

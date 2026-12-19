import { hashSeed, mulberry32 } from './regionalSync';

export const MSC_UNLOCK_MPL_SEASON = 2;
export const MSERIES_UNLOCK_MPL_SEASON = 4;

export interface TierARegionalQualifier {
  code: string;
  name: string;
  regionLabel: string;
}

/** Real Tier-A regional pro leagues that qualify clubs to international MLBB events */
export const TIER_A_REGIONAL_QUALIFIERS: TierARegionalQualifier[] = [
  { code: 'ID', name: 'MPL Indonesia', regionLabel: 'Indonesia' },
  { code: 'PH', name: 'MPL Philippines', regionLabel: 'Philippines' },
  { code: 'MY', name: 'MPL Malaysia', regionLabel: 'Malaysia' },
  { code: 'EECA', name: 'MCC (EECA)', regionLabel: 'Rusia & Asia Tengah' },
  { code: 'TR', name: 'MTC Türkiye', regionLabel: 'Türkiye' },
  { code: 'MENA', name: 'MPL MENA', regionLabel: 'Timur Tengah & Afrika Utara' },
  { code: 'KH', name: 'MPL Cambodia', regionLabel: 'Kamboja' },
  { code: 'SG', name: 'MPL Singapore', regionLabel: 'Singapura' },
  { code: 'LATAM', name: 'MPL LATAM', regionLabel: 'Amerika Latin' },
];

export type SeasonSlotId =
  | 'regional_s1'
  | 'club_cup'
  | 'asean_games'
  | 'msc'
  | 'regional_s2'
  | 'mseries';

export interface SeasonCalendarSlot {
  id: SeasonSlotId;
  title: string;
  shortTitle: string;
  subtitle: string;
  tierLabel: string;
  startMonth: number; // 1 = Jan ... 15 = Mar (+1)
  endMonth: number;
  monthRangeLabel: string;
  active: boolean;
  unlockLabel?: string;
  targetTab: 'mpl_id' | 'msc' | 'mseries' | 'nations' | 'history';
}

export interface AnnualSeasonCalendar {
  cycleYear: number;
  totalMonths: number; // 12..15 randomized per year
  durationLabel: string;
  slots: SeasonCalendarSlot[];
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function formatMonthIndex(monthNum: number): string {
  const zeroBased = Math.max(0, monthNum - 1);
  const m = MONTH_NAMES[zeroBased % 12];
  const yearOffset = Math.floor(zeroBased / 12);
  return yearOffset > 0 ? `${m} (+${yearOffset})` : m;
}

export function formatMonthRange(startMonth: number, endMonth: number): string {
  if (startMonth === endMonth) return formatMonthIndex(startMonth);
  return `${formatMonthIndex(startMonth)}–${formatMonthIndex(endMonth)}`;
}

export function isMscUnlocked(mplIdSeason: number): boolean {
  return mplIdSeason >= MSC_UNLOCK_MPL_SEASON;
}

export function isMSeriesUnlocked(mplIdSeason: number): boolean {
  return mplIdSeason >= MSERIES_UNLOCK_MPL_SEASON;
}

/**
 * Generates a deterministic randomized annual esports calendar spanning 12–15 months:
 * - Always starts in Jan–Feb with Tier-A regional qualifiers (MPL, MCC EECA, MTC, etc.)
 * - Pre-international gap: 1 domestic national Club Cup
 * - Adjusted ASEAN Games / ASEAN Cup national tournament window
 * - MSC / EWC active starting when MPL reaches Season 2
 * - Split 2 regional qualifiers
 * - M-Series World active starting when MPL reaches Season 4
 */
export function generateAnnualSeasonCalendar(params: {
  cycleYear: number;
  oddIdSeason: number;
  evenIdSeason: number;
  phOddSeason: number;
  phEvenSeason: number;
  myOddSeason: number;
  myEvenSeason: number;
  mSeriesEdition: number;
}): AnnualSeasonCalendar {
  const rng = mulberry32(hashSeed(`season-calendar-v1:${params.cycleYear}`));
  // Total annual duration varies naturally between 12 and 15 months
  const totalMonths = 12 + Math.floor(rng() * 4); // 12 | 13 | 14 | 15

  const regionalS1Start = 1;
  const regionalS1End = 2; // Fixed Jan–Feb opening

  const extraMonths = totalMonths - 12; // 0..3
  const cupSpan = 1;
  const aseanSpan = extraMonths >= 2 && rng() > 0.45 ? 2 : 1;
  const mscSpan = extraMonths >= 1 && rng() > 0.5 ? 2 : 1;
  const split2Span = 2;
  const mseriesSpan = 1;

  // Gap before international
  const clubCupStart = regionalS1End + 1;
  const clubCupEnd = clubCupStart + cupSpan - 1;

  // ASEAN Games slot adjusted cleanly before or right around mid-year
  const aseanStart = clubCupEnd + 1;
  const aseanEnd = aseanStart + aseanSpan - 1;

  // MSC / EWC window
  const mscStart = aseanEnd + 1;
  const mscEnd = Math.min(totalMonths - 3, mscStart + mscSpan - 1);

  // Split 2 Regional
  const regionalS2Start = mscEnd + 1;
  const regionalS2End = Math.min(totalMonths - 1, regionalS2Start + split2Span - 1);

  // M-Series World closes the annual calendar (up to month 12..15)
  const mseriesStart = Math.max(regionalS2End + 1, totalMonths - mseriesSpan + 1);
  const mseriesEnd = totalMonths;

  const mscActive = isMscUnlocked(params.oddIdSeason);
  const mseriesActive = isMSeriesUnlocked(params.evenIdSeason);

  const slots: SeasonCalendarSlot[] = [
    {
      id: 'regional_s1',
      title: `Regional S1 (ID S${params.oddIdSeason})`,
      shortTitle: `ID S${params.oddIdSeason}`,
      subtitle: `PH S${params.phOddSeason} · MY S${params.myOddSeason} · MCC/MTC`,
      tierLabel: 'A-Tier',
      startMonth: regionalS1Start,
      endMonth: regionalS1End,
      monthRangeLabel: formatMonthRange(regionalS1Start, regionalS1End),
      active: true,
      targetTab: 'mpl_id',
    },
    {
      id: 'club_cup',
      title: 'Cup Nasional Klub',
      shortTitle: 'Club Cup',
      subtitle: 'Turnamen klub domestik',
      tierLabel: 'A/B-Tier',
      startMonth: clubCupStart,
      endMonth: clubCupEnd,
      monthRangeLabel: formatMonthRange(clubCupStart, clubCupEnd),
      active: true,
      targetTab: 'history',
    },
    {
      id: 'asean_games',
      title: 'ASEAN Cup (Negara)',
      shortTitle: 'ASEAN Cup',
      subtitle: '9 negara Asia Tenggara',
      tierLabel: 'Negara',
      startMonth: aseanStart,
      endMonth: aseanEnd,
      monthRangeLabel: formatMonthRange(aseanStart, aseanEnd),
      active: true,
      targetTab: 'nations',
    },
    {
      id: 'msc',
      title: `MSC / EWC S${params.cycleYear}`,
      shortTitle: `MSC S${params.cycleYear}`,
      subtitle: mscActive ? `Dari ID S${params.oddIdSeason}` : 'Mulai MPL S2',
      tierLabel: 'S-Tier',
      startMonth: mscStart,
      endMonth: mscEnd,
      monthRangeLabel: formatMonthRange(mscStart, mscEnd),
      active: mscActive,
      unlockLabel: mscActive ? undefined : 'Mulai MPL S2',
      targetTab: 'msc',
    },
    {
      id: 'regional_s2',
      title: `Regional S2 (ID S${params.evenIdSeason})`,
      shortTitle: `ID S${params.evenIdSeason}`,
      subtitle: `PH S${params.phEvenSeason} · MY S${params.myEvenSeason} · MCC/MTC`,
      tierLabel: 'A-Tier',
      startMonth: regionalS2Start,
      endMonth: regionalS2End,
      monthRangeLabel: formatMonthRange(regionalS2Start, regionalS2End),
      active: true,
      targetTab: 'mpl_id',
    },
    {
      id: 'mseries',
      title: `M${params.mSeriesEdition} World`,
      shortTitle: `M${params.mSeriesEdition} World`,
      subtitle: mseriesActive ? `Dari ID S${params.evenIdSeason}` : 'Mulai MPL S4',
      tierLabel: 'S-Tier',
      startMonth: mseriesStart,
      endMonth: mseriesEnd,
      monthRangeLabel: formatMonthRange(mseriesStart, mseriesEnd),
      active: mseriesActive,
      unlockLabel: mseriesActive ? undefined : 'Mulai MPL S4',
      targetTab: 'mseries',
    },
  ];

  return {
    cycleYear: params.cycleYear,
    totalMonths,
    durationLabel: `${totalMonths} bulan`,
    slots,
  };
}

import { ArrowRight, Calendar, CheckCircle2, Lock } from 'lucide-react';
import { useMemo } from 'react';
import type { CalendarPhase } from '../types/mpl';
import { generateAnnualSeasonCalendar, type SeasonCalendarSlot } from '../utils/seasonCalendar';

interface CalendarRoadmapBarProps {
  year: number;
  phase: CalendarPhase;
  oddIdSeason: number;
  evenIdSeason: number;
  phOddSeason: number;
  phEvenSeason: number;
  myOddSeason: number;
  myEvenSeason: number;
  mSeriesEdition: number;
  canAdvance: boolean;
  blockReason?: string;
  progressText?: string;
  onAdvancePhase: () => void;
  onJumpToTab: (tab: 'mpl_id' | 'msc' | 'mseries' | 'nations' | 'history') => void;
}

export function CalendarRoadmapBar({
  year,
  phase,
  oddIdSeason,
  evenIdSeason,
  phOddSeason,
  phEvenSeason,
  myOddSeason,
  myEvenSeason,
  mSeriesEdition,
  canAdvance,
  blockReason,
  progressText,
  onAdvancePhase,
  onJumpToTab,
}: CalendarRoadmapBarProps) {
  const calendar = useMemo(
    () =>
      generateAnnualSeasonCalendar({
        cycleYear: year,
        oddIdSeason,
        evenIdSeason,
        phOddSeason,
        phEvenSeason,
        myOddSeason,
        myEvenSeason,
        mSeriesEdition,
      }),
    [year, oddIdSeason, evenIdSeason, phOddSeason, phEvenSeason, myOddSeason, myEvenSeason, mSeriesEdition]
  );

  const mscActive = calendar.slots.find((s) => s.id === 'msc')?.active ?? true;
  const mseriesActive = calendar.slots.find((s) => s.id === 'mseries')?.active ?? true;

  const isSlotCurrent = (slotId: SeasonCalendarSlot['id']) => {
    if (slotId === 'regional_s1' && phase === 'mpl_odd') return true;
    if (slotId === 'msc' && phase === 'msc') return true;
    if (slotId === 'regional_s2' && phase === 'mpl_even') return true;
    if (slotId === 'mseries' && phase === 'mseries') return true;
    return false;
  };

  const isSlotDone = (slotId: SeasonCalendarSlot['id']) => {
    if (phase === 'msc') {
      return slotId === 'regional_s1' || slotId === 'club_cup';
    }
    if (phase === 'mpl_even') {
      return slotId === 'regional_s1' || slotId === 'club_cup' || (slotId === 'msc' && mscActive);
    }
    if (phase === 'mseries') {
      return (
        slotId === 'regional_s1' ||
        slotId === 'club_cup' ||
        (slotId === 'msc' && mscActive) ||
        slotId === 'regional_s2'
      );
    }
    return false;
  };

  const nextLabel =
    phase === 'mpl_odd'
      ? mscActive
        ? `Lanjut ke MSC S${year}`
        : `Lanjut ke Split 2 (ID S${evenIdSeason})`
      : phase === 'msc'
        ? `Lanjut ke MPL S${evenIdSeason}`
        : phase === 'mpl_even'
          ? mseriesActive
            ? `Lanjut ke M${mSeriesEdition} World`
            : `Next Year (ID S${evenIdSeason + 1})`
          : `Next Season (ID S${oddIdSeason + 2})`;

  return (
    <div
      className="border-b border-[#2d3036] bg-[#16181d]"
      data-testid="calendar-roadmap-bar"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Calendar className="h-3.5 w-3.5 text-[#70b0ff]" />
            <span className="text-[11.5px] font-semibold text-[#d1d5db]">
              Tahun {year}
            </span>
            <span
              data-testid="calendar-duration-label"
              className="rounded-[2px] border border-[#32363d] bg-[#1a1c20] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#93c5fd]"
            >
              {calendar.durationLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {calendar.slots.map((slot, idx) => {
              const isCurrent = isSlotCurrent(slot.id);
              const isDone = isSlotDone(slot.id);
              const isLockedFuture = !slot.active;
              const jumpTarget =
                slot.id === 'club_cup'
                  ? 'history'
                  : slot.targetTab;
              return (
                <div key={slot.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onJumpToTab(jumpTarget)}
                    data-testid={`roadmap-step-${slot.id}`}
                    title={`${slot.title} (${slot.monthRangeLabel}) · ${slot.subtitle}`}
                    className={`flex items-center gap-1.5 rounded-[3px] border px-2 py-1 text-left transition-colors ${
                      isCurrent
                        ? 'border-[#70b0ff] bg-[#1f2c40] text-white'
                        : isDone
                          ? 'border-[#254d23] bg-[#152814] text-[#86efac]'
                          : isLockedFuture
                            ? 'border-[#2d3036] bg-[#15171b] text-[#6b7280] hover:text-[#9ca3af]'
                            : 'border-[#2e3238] bg-[#1b1e23] text-[#cbd5e1] hover:text-white'
                    }`}
                  >
                    {isDone && <CheckCircle2 className="h-3 w-3 shrink-0 text-[#4ade80]" />}
                    {isLockedFuture && <Lock className="h-2.5 w-2.5 shrink-0 text-[#6b7280]" />}
                    <div>
                      <div className="flex items-center gap-1 text-[10.5px] font-bold leading-tight whitespace-nowrap">
                        <span>{slot.shortTitle}</span>
                        <span className="font-mono text-[9.5px] font-medium opacity-75">
                          {slot.monthRangeLabel}
                        </span>
                      </div>
                      <div className="text-[9.5px] leading-tight opacity-75 whitespace-nowrap">
                        {slot.unlockLabel ? slot.unlockLabel : slot.tierLabel}
                      </div>
                    </div>
                  </button>
                  {idx < calendar.slots.length - 1 && (
                    <span className="hidden text-[10px] text-[#4b5563] sm:inline" aria-hidden="true">
                      →
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <button
            type="button"
            disabled={!canAdvance}
            aria-disabled={!canAdvance}
            title={canAdvance ? nextLabel : blockReason}
            onClick={() => {
              if (canAdvance) onAdvancePhase();
            }}
            data-testid="next-season-btn"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-[12px] font-bold whitespace-nowrap transition-colors ${
              canAdvance
                ? 'border-[#22c55e]/60 bg-[#185817] text-white hover:bg-[#1f701e]'
                : 'cursor-not-allowed border-[#343840] bg-[#1f2228] text-[#8b949e]'
            }`}
          >
            {!canAdvance && <Lock className="h-3.5 w-3.5 shrink-0 text-[#9ca3af]" />}
            <span>{nextLabel}</span>
            {canAdvance && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
          {!canAdvance && progressText && (
            <span
              data-testid="advance-lock-hint"
              className="text-[10.5px] text-[#9ca3af]"
            >
              Terkunci · {progressText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

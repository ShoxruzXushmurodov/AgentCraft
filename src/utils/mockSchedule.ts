import type { MockTest } from '../types/mock.ts';

export const TASHKENT_TZ = 'Asia/Tashkent';

export type MockSchedulePhase =
  | 'before_entry'
  | 'entry_open'
  | 'entry_closed_active'
  | 'waiting_results'
  | 'results_open'
  | 'closed';

export interface MockScheduleInfo {
  phase: MockSchedulePhase;
  statusKey: 'upcoming' | 'live' | 'closed';
  statusLabel: string;
  canNewCandidateEnter: boolean;
  isClosedForAll: boolean;
  areResultsReleased: boolean;
  startsAtMs: number | null;
  entryEndsAtMs: number | null;
  closesAtMs: number | null;
  resultsReleaseAtMs: number | null;
  effectiveEndMs: number | null;
}

export function formatTashkentDateTime(ms?: number | null): string {
  if (!ms) return 'Istalgan vaqtda';
  return new Date(ms).toLocaleString('uz-UZ', {
    timeZone: TASHKENT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatTashkentTime(ms?: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleTimeString('uz-UZ', {
    timeZone: TASHKENT_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function getMockScheduleInfo(mock: MockTest, nowMs: number = Date.now()): MockScheduleInfo {
  const startsAtMs = mock.startsAtMs ?? null;
  const entryEndsAtMs = mock.entryEndsAtMs ?? null;
  const closesAtMs = mock.closesAtMs ?? null;
  const resultsReleaseAtMs = mock.resultsReleaseAtMs ?? null;

  const isScheduledTimePassed = Boolean(resultsReleaseAtMs && nowMs >= resultsReleaseAtMs);
  const areResultsReleased = resultsReleaseAtMs
    ? Boolean(mock.resultsPublished || isScheduledTimePassed)
    : Boolean(mock.resultsPublished);

  if (mock.mode === 'mashq') {
    const isClosed = mock.status === 'closed';
    return {
      phase: isClosed ? (areResultsReleased ? 'results_open' : 'closed') : 'entry_open',
      statusKey: isClosed ? 'closed' : 'live',
      statusLabel: isClosed ? 'Yopilgan' : 'Boshlangan',
      canNewCandidateEnter: !isClosed,
      isClosedForAll: isClosed,
      areResultsReleased: isClosed ? true : areResultsReleased,
      startsAtMs,
      entryEndsAtMs,
      closesAtMs,
      resultsReleaseAtMs,
      effectiveEndMs: null,
    };
  }

  // Explicit admin closure or hard close time reached (e.g. 23:00 Tashkent)
  if (mock.status === 'closed' || (closesAtMs !== null && nowMs >= closesAtMs)) {
    return {
      phase: areResultsReleased ? 'results_open' : 'waiting_results',
      statusKey: 'closed',
      statusLabel: 'Yopilgan',
      canNewCandidateEnter: false,
      isClosedForAll: true,
      areResultsReleased,
      startsAtMs,
      entryEndsAtMs,
      closesAtMs,
      resultsReleaseAtMs,
      effectiveEndMs: closesAtMs,
    };
  }

  const hasStarted =
    mock.status === 'live' || (startsAtMs !== null && nowMs >= startsAtMs);

  // Entry window closed (e.g. 22:00-23:00), already-started solvers still active until 23:00 or duration
  if (hasStarted && entryEndsAtMs !== null && nowMs >= entryEndsAtMs) {
    const startAnchor = mock.liveStartedAtMs ?? startsAtMs ?? nowMs;
    const durationEnd = startAnchor + mock.durationMinutes * 60_000;
    const effectiveEndMs = closesAtMs !== null ? Math.min(durationEnd, closesAtMs) : durationEnd;
    if (nowMs >= effectiveEndMs) {
      return {
        phase: areResultsReleased ? 'results_open' : 'waiting_results',
        statusKey: 'closed',
        statusLabel: 'Yopilgan',
        canNewCandidateEnter: false,
        isClosedForAll: true,
        areResultsReleased,
        startsAtMs,
        entryEndsAtMs,
        closesAtMs,
        resultsReleaseAtMs,
        effectiveEndMs,
      };
    }
    return {
      phase: 'entry_closed_active',
      statusKey: 'live',
      statusLabel: 'Kirish yopilgan',
      canNewCandidateEnter: false,
      isClosedForAll: false,
      areResultsReleased,
      startsAtMs,
      entryEndsAtMs,
      closesAtMs,
      resultsReleaseAtMs,
      effectiveEndMs,
    };
  }

  if (hasStarted) {
    const startAnchor = mock.liveStartedAtMs ?? startsAtMs ?? nowMs;
    const durationEnd = startAnchor + mock.durationMinutes * 60_000;
    const effectiveEndMs = closesAtMs !== null ? Math.min(durationEnd, closesAtMs) : durationEnd;

    if (nowMs >= effectiveEndMs) {
      return {
        phase: areResultsReleased ? 'results_open' : 'waiting_results',
        statusKey: 'closed',
        statusLabel: 'Yopilgan',
        canNewCandidateEnter: false,
        isClosedForAll: true,
        areResultsReleased,
        startsAtMs,
        entryEndsAtMs,
        closesAtMs,
        resultsReleaseAtMs,
        effectiveEndMs,
      };
    }

    return {
      phase: 'entry_open',
      statusKey: 'live',
      statusLabel: 'Boshlangan',
      canNewCandidateEnter: true,
      isClosedForAll: false,
      areResultsReleased,
      startsAtMs,
      entryEndsAtMs,
      closesAtMs,
      resultsReleaseAtMs,
      effectiveEndMs,
    };
  }

  return {
    phase: 'before_entry',
    statusKey: 'upcoming',
    statusLabel: 'Kutilmoqda',
    canNewCandidateEnter: true,
    isClosedForAll: false,
    areResultsReleased,
    startsAtMs,
    entryEndsAtMs,
    closesAtMs,
    resultsReleaseAtMs,
    effectiveEndMs: closesAtMs,
  };
}

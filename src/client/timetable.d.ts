import type { ScheduleState } from '../shared/schedule';

type Timetable = NonNullable<Extract<ScheduleState, { version: 4 }>['timetable']>;
export function mountTimetable(parent: ShadowRoot, options: {
  initial: Timetable;
  save: (value: Timetable) => boolean;
  CATEGORIES: Record<string, { name: string; short: string; color: string; bg: string; ink: string; retired?: boolean }>;
  DAY_NAMES: string[];
}): () => void;

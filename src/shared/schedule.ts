import { z } from 'zod';

const categories = ['japanese', 'jp', 'japanese_italki', 'fitness', 'game', 'graphics', 'ta', 'english', 'english_human', 'japanese_drama', 'american_drama', 'csharp_eng', 'art_3d', 'drawing_art', 'personal_tech_art', 'routine'] as const;
const event = z.object({
  id: z.string().min(1).max(200), day: z.number().int().min(0).max(6),
  start: z.number().int().min(0).max(1439), end: z.number().int().min(1).max(1440),
  category: z.enum(categories), title: z.string().min(1).max(80), notes: z.string().max(1000),
}).passthrough().refine(item => item.end > item.start, 'Invalid schedule duration');
const events = z.array(event).max(2000).refine(items => new Set(items.map(item => item.id)).size === items.length, 'Duplicate schedule IDs');
const weeklyState = z.object({
  version: z.literal(2), activeWeek: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), events,
  view: z.object({ filter: z.enum(['all', ...categories]), showRoutines: z.boolean(), foldRoutines: z.boolean().optional() }).passthrough(),
  legacyWeeks: z.record(z.string(), z.object({ events }).passthrough()).optional(),
}).passthrough();
const identifier = z.string().min(1).max(200);
const planCategory = z.union([
  z.enum(categories),
  z.string().startsWith('custom:').max(31).refine(value => !!value.slice(7).trim()),
]);
const categoryNames = z.record(planCategory, z.string().max(24).refine(value => !!value.trim()));
const task = z.object({
  id: identifier,
  title: z.string().max(80).refine(value => value.trim().length > 0),
  category: planCategory.optional(),
  notes: z.string().max(1000),
  done: z.boolean(),
  starred: z.boolean(),
  start: z.number().int().min(0).max(1439).optional(),
  end: z.number().int().min(1).max(1440).optional(),
  sourceId: identifier.optional(),
}).strict().refine(({ start, end }) => start === undefined ? end === undefined : end !== undefined && end > start);

const dailyPlans = z.record(z.iso.date().regex(/^[1-9]/), z.array(task)).refine(plans => {
  const ids = new Set<string>();
  for (const tasks of Object.values(plans)) {
    const sources = new Set<string>();
    for (const item of tasks) {
      if (ids.has(item.id) || (item.sourceId && sources.has(item.sourceId))) return false;
      ids.add(item.id);
      if (item.sourceId) sources.add(item.sourceId);
    }
  }
  return true;
});

const goal = z.object({
  id: identifier,
  category: planCategory,
  minutes: z.number().int().min(1).max(1440).optional(),
  title: z.string().max(80).refine(value => value.trim().length > 0),
  target: z.number().int().min(1).max(365),
  current: z.number().int().min(0).max(365),
  manual: z.number().int().positive().optional(),
}).strict().refine(item => item.current <= item.target && (item.manual ?? 0) <= item.current);
const weeklyPlans = z.record(
  z.iso.date().regex(/^[1-9]/).refine(date => new Date(date).getUTCDay() === 1),
  z.array(goal).refine(items => new Set(items.map(item => item.id)).size === items.length),
);

// Preserve the v2 field order used by the on-disk revision checksum.
export const scheduleStateSchema = z.discriminatedUnion('version', [
  weeklyState,
  weeklyState.extend({ version: z.literal(3), dailyPlans }),
  weeklyState.extend({
    version: z.literal(4), dailyPlans, weeklyPlans, categoryNames: categoryNames.optional(),
    categoryColors: z.record(planCategory, z.string().regex(/^#[a-f0-9]{6}$/i)).optional(),
    deletedCategories: z.array(planCategory).optional(),
    // The old events field remains archived, even after the first timetable edit.
    timetable: z.strictObject({ events, view: weeklyState.shape.view }).optional(),
  }),
]).refine(value => (value.version >= 3 || !('dailyPlans' in value)) &&
  (value.version === 4 || ['weeklyPlans', 'categoryNames', 'categoryColors', 'deletedCategories', 'timetable']
    .every(field => !(field in value))));

export type ScheduleState = z.infer<typeof scheduleStateSchema>;
export type ScheduleDocument = { revision: string | null; state: ScheduleState | null };

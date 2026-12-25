import { z } from 'zod';

const id = z.string().min(1).max(120);
const completedIds = (limit: number) => z.array(id).max(limit).refine(ids => new Set(ids).size === ids.length);
const progress = z.object({
  version: z.literal(1),
  completedIds: completedIds(200),
  updatedAt: z.string().max(64).optional(),
}).strict();

export const quadrants = ['do', 'plan', 'delegate', 'drop'] as const;
const entry = z.object({
  id,
  quadrant: z.enum(quadrants),
  // Omitted fields follow the original translated course material.
  title: z.string().max(240).refine(value => !!value.trim()).optional(),
  category: z.string().max(80).optional(),
  notes: z.string().max(2000).optional(),
}).strict();

export const roadmapStateSchema = z.discriminatedUnion('version', [
  progress,
  progress.extend({
    version: z.literal(2),
    completedIds: completedIds(1200),
    items: z.array(entry).max(1000).refine(items =>
      new Set(items.map(item => item.id)).size === items.length),
  }),
]);

export type MatrixItem = z.infer<typeof entry>;
export type RoadmapState = z.infer<typeof roadmapStateSchema>;
export type MatrixState = Extract<RoadmapState, { version: 2 }>;
export type RoadmapDocument = { revision: string | null; state: RoadmapState | null };

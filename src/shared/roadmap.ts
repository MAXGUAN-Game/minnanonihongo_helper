import { z } from 'zod';

const completedIdsSchema = z
  .array(z.string().min(1).max(120))
  .max(200)
  .refine(items => new Set(items).size === items.length, 'Duplicate roadmap IDs');

export const roadmapStateSchema = z.object({
  version: z.literal(1),
  completedIds: completedIdsSchema,
  updatedAt: z.string().max(64).optional(),
}).strict();

export type RoadmapState = z.infer<typeof roadmapStateSchema>;
export type RoadmapDocument = { revision: string | null; state: RoadmapState | null };

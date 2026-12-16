import { z } from 'zod';

export const forms = ['ます形','辞书形','ない形','て形','た形','可能形','意向形','命令形','禁止形','条件形'] as const;
export type Form = typeof forms[number];
export const formSchema = z.enum(forms);
export const verbAnswer = z.object({
  selected: formSchema, values: z.partialRecord(formSchema, z.string().trim().max(100)),
}).strict();
export type VerbAnswer = z.infer<typeof verbAnswer>;
export type VerbPrompt = { id:string; prompt:string; meaning:string; context:string; local:boolean; omitted:Form[] };
export type VerbResult = { correct:boolean; given:Form; expected:Partial<Record<Form,string>>; errors:Form[]; group:string };
export const verbRow = z.object({
  id:z.uuid(), wordId:z.string().min(1).max(160), given:formSchema, local:z.boolean(),
  status:z.enum(['queued','current','past']), first:z.boolean().optional(), last:verbAnswer.optional(), passed:z.boolean(),
}).strict();
export type VerbRow = z.infer<typeof verbRow>;
export type VerbState = { question:VerbPrompt; last?:VerbAnswer; result?:VerbResult };

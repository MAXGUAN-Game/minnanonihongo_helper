import { z } from 'zod';
import { practiceAttemptSchema, type PracticeQuestion } from './ai-practice';
import { verbAnswer, type VerbPrompt, type VerbResult } from './verbs';
import type { Lesson } from './types';

export const kanaTask = z.object({
  type:z.literal('kana'), mode:z.enum(['kana','ai']), prompt:z.string().min(1).max(40),
  meaning:z.string().max(200).optional(),
}).strict();
export const listeningTask = z.object({
  type:z.literal('listen'), lessonId:z.number().int().min(1).max(50), itemId:z.string().min(1).max(160),
}).strict();
const source = z.discriminatedUnion('type', [
  kanaTask, listeningTask,
  z.object({type:z.literal('ai'), questionId:z.uuid(), mode:z.enum(['text','audio'])}).strict(),
  z.object({type:z.literal('verb'), questionId:z.uuid()}).strict(),
]);
export type Source = z.infer<typeof source>;
export const mistakeSchema = z.object({id:z.string().regex(/^[a-f0-9]{64}$/), source}).strict();
export type Mistake = z.infer<typeof mistakeSchema>;
export const firstAnswer = z.object({id:z.uuid(), source:z.union([kanaTask,listeningTask]), correct:z.boolean()}).strict();
export const drawSchema = z.object({
  id:z.uuid(), key:z.string().regex(/^[a-f0-9]{64}$/), first:z.boolean().optional(),
  attempt:practiceAttemptSchema.optional(),
}).strict();
export type Draw = z.infer<typeof drawSchema>;
export type Replay = {count:number; draw?:Draw; task?:
  | z.infer<typeof kanaTask>
  | {type:'listen'; item:Lesson['listening'][number]; lessonId:number}
  | {type:'ai'; question:PracticeQuestion; mode:'audio'|'text'}
  | {type:'verb'; question:VerbPrompt}
};
export const retryInput = z.object({id:z.uuid(),answer:z.union([verbAnswer,z.string().trim().min(1).max(100)])}).strict();
export type RetryResult = {correct:boolean; result?:VerbResult; feedback?:string; removed:boolean; count:number};

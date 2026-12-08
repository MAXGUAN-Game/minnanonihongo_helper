import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { vocabularyForLesson } from '../src/content/vocabulary';
import type { PracticeCurrent } from '../src/shared/ai-practice';
import { configurePractice, createPractice, generatePractice, reference } from './practice-fixtures';
import { provider } from './recordings-fixtures';

type App = ReturnType<typeof createPractice>['app'];
async function markMastered(app: App, lessonId: number, surface: string) {
  const word = vocabularyForLesson(lessonId).words.find(entry => entry.word === surface)!;
  const response = await app.inject({
    method: 'PATCH', url: `/api/lessons/${lessonId}/vocabulary/${word.id}/mastery`, payload: { mastered: true },
  });
  expect(response.statusCode).toBe(200);
}

it('retries mastered content words and allows a mastered verb required by the target grammar', async () => {
  const { app, aiFetch } = createPractice();
  await configurePractice(app);
  await markMastered(app, 10, '猫');
  await markMastered(app, 10, 'あります');
  const replacement = { jp: '隣にコンビニがあります。', kana: 'となりにこんびにがあります。', zh: '旁边有一家便利店。' };
  aiFetch.mockResolvedValueOnce(provider({ kind: 'dictation', sentence: { jp: '猫がいます。', kana: 'ねこがいます。', zh: '有一只猫。' } }));
  aiFetch.mockResolvedValueOnce(provider({ kind: 'dictation', sentence: replacement }));
  aiFetch.mockResolvedValueOnce(provider({ valid: true }));
  const question = await generatePractice(app, 'dictation', 10);
  expect(question.content).toEqual({ kind: 'dictation', sentence: replacement });
  const [initial, retry, audit] = aiFetch.mock.calls.map(([, init]) => JSON.parse(JSON.parse(init!.body as string).messages[1].content));
  expect(initial.vocabulary).not.toContainEqual(expect.objectContaining({ word: '猫' }));
  expect(initial.vocabulary).toContainEqual(expect.objectContaining({ word: 'あります' }));
  expect(initial.masteredVocabulary).toBeUndefined();
  expect(initial.generationPlan.preferredVocabulary).toBeUndefined();
  expect(initial.studiedVocabulary.split('、')).not.toContain('猫');
  expect(retry.retry).toContain('猫');
  expect(retry.repairCandidate).toBeUndefined();
  expect(audit).toMatchObject({ purpose: 'scope-audit', vocabulary: initial.vocabulary, masteredVocabulary: expect.arrayContaining([expect.objectContaining({ word: '猫' })]) });
});

it('excludes a queued sentence after mastery changes', async () => {
  const { app, aiFetch } = createPractice();
  await configurePractice(app);
  aiFetch.mockResolvedValueOnce(provider({ kind: 'dictation', sentence: reference }));
  aiFetch.mockResolvedValueOnce(provider({ valid: true }));
  const scope = { lessonId: 1, kind: 'dictation' };
  const response = await app.inject({ method: 'POST', url: '/api/ai-practice/prefetch', payload: { ...scope, clientRequestId: randomUUID() } });
  expect(response.statusCode, response.body).toBe(200);
  const candidate = response.json<PracticeCurrent>().question!;
  const queued = () => app.inject('/api/ai-practice/queued?lessonId=1&kind=dictation');
  expect((await queued()).json()).toMatchObject([{ question: { id: candidate.id } }]);
  await markMastered(app, 1, '学生');
  expect((await queued()).json()).toEqual([]);
  const activation = await app.inject({ method: 'POST', url: `/api/ai-practice/questions/${candidate.id}/activate`, payload: scope });
  expect(activation.json()).toEqual({ question: null, attempt: null });
});

it('uses supporting words after a constrained draw fails in a mostly mastered unit', async () => {
  const { app, aiFetch } = createPractice();
  await configurePractice(app);
  const words = vocabularyForLesson(10).words;
  const remaining = new Set(['コンビニ', 'あります', ...words.filter(word => !['猫', 'コンビニ', 'あります'].includes(word.word)).slice(0, Math.ceil(words.length / 3)).map(word => word.word)]);
  for (const word of words.filter(word => !remaining.has(word.word))) {
    await markMastered(app, 10, word.word);
  }
  const sentence = { jp: '猫がコンビニの前にいます。', kana: 'ねこがこんびにのまえにいます。', zh: '猫在便利店门口。' };
  for (let attempt = 0; attempt < 2; attempt++) aiFetch.mockResolvedValueOnce(provider({ kind: 'dictation', sentence }));
  aiFetch.mockResolvedValueOnce(provider({ valid: true }));
  const scope = { lessonId: 10, kind: 'dictation' };
  const response = await app.inject({ method: 'POST', url: '/api/ai-practice/prefetch', payload: { ...scope, clientRequestId: randomUUID() } });
  expect(response.statusCode, response.body).toBe(200);
  const question = response.json<PracticeCurrent>().question!;
  const [initial, fallback, audit] = aiFetch.mock.calls.map(([, init]) => JSON.parse(JSON.parse(init!.body as string).messages[1].content));
  expect(initial.vocabulary).not.toContainEqual(expect.objectContaining({ word: '猫' }));
  expect(fallback).toMatchObject({ allowSupportingVocabulary: true, vocabulary: expect.arrayContaining([expect.objectContaining({ word: '猫' })]) });
  expect(audit).toMatchObject({ purpose: 'scope-audit', allowSupportingVocabulary: true });
  const activate = () => app.inject({ method: 'POST', url: `/api/ai-practice/questions/${question.id}/activate`, payload: scope });
  expect((await activate()).json()).toMatchObject({ question: { id: question.id } });
  await markMastered(app, 10, 'コンビニ');
  expect((await activate()).json()).toEqual({ question: null, attempt: null });
});

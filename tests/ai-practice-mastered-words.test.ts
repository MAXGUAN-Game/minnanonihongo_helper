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
  expect(initial.masteredVocabulary.map(({ word }: { word: string }) => word)).toEqual(expect.arrayContaining(['猫', 'あります']));
  expect(initial.generationPlan.preferredVocabulary).not.toContainEqual(expect.objectContaining({ word: '猫' }));
  expect(retry.retry).toContain('猫');
  expect(audit).toMatchObject({ purpose: 'scope-audit', masteredVocabulary: initial.masteredVocabulary });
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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { buildApp, type AppOptions } from '../src/server/app';
import { cumulativeVocabularyUpTo, grammarSummaryRange, practiceNearDuplicate } from '../src/server/ai-practice';
import type { PracticeContent, PracticeCurrent } from '../src/shared/ai-practice';
import { getLesson } from '../src/content';
import { fixtureKey, provider } from './recordings-fixtures';

const apps: ReturnType<typeof buildApp>[] = [];
const dirs: string[] = [];

function createApp(aiFetch: typeof fetch, options: AppOptions = {}) {
  const dataDir = options.dataDir ?? mkdtempSync(join(tmpdir(), 'nihongo-naturalness-test-'));
  if (!dirs.includes(dataDir)) dirs.push(dataDir);
  const app = buildApp({ dataDir, practiceRandom: () => 0, aiFetch, ...options });
  apps.push(app);
  return { app, dataDir };
}

async function configureKey(app: ReturnType<typeof buildApp>) {
  expect((await app.inject({ method: 'PATCH', url: '/api/settings', payload: { apiKey: fixtureKey } })).statusCode).toBe(200);
}

const contextOf = (init: RequestInit) => JSON.parse(JSON.parse(init.body as string).messages[1].content);
const bodyOf = (init: RequestInit) => JSON.parse(init.body as string);

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
  for (const dir of dirs.splice(0)) {
    if (dirname(resolve(dir)) !== resolve(tmpdir()) || !basename(dir).startsWith('nihongo-naturalness-test-')) {
      throw new Error('Unexpected test path');
    }
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('cumulative curriculum scope helpers', () => {
  it('builds cumulative vocabulary and grammar boundaries across lessons 1..50', () => {
    expect(cumulativeVocabularyUpTo(0)).toBe('');
    expect(grammarSummaryRange(1, 0)).toEqual([]);
    expect(grammarSummaryRange(51, 50)).toEqual([]);

    const vocab34 = cumulativeVocabularyUpTo(34);
    expect(vocab34).toContain('バス');
    expect(vocab34).toContain('駅');
    expect(vocab34).toContain('ボタン');

    const excluded = cumulativeVocabularyUpTo(34, new Set(['バス']));
    expect(excluded.split('、')).not.toContain('バス');
    expect(excluded.split('、')).toContain('駅');

    const studied34 = grammarSummaryRange(1, 34);
    expect(studied34).toHaveLength(34);
    expect(studied34[0]).toMatch(/^L1:/);
    expect(studied34[33]).toMatch(/^L34:/);

    const future36 = grammarSummaryRange(36, 50);
    expect(future36).toHaveLength(15);
    expect(future36[0]).toMatch(/^L36:/);
    expect(future36.some(line => line.includes('受身'))).toBe(true);
  });
});

describe('natural everyday Japanese generation and audit', () => {
  it('opens cumulative 1..lessonId vocabulary/grammar for lesson 35 while barring future grammar and forced collocations', async () => {
    const calls: Array<{ system: string; context: Record<string, any>; final: string; temperature: number }> = [];
    const unnatural: PracticeContent = {
      kind: 'dictation',
      sentence: { jp: '花の色はどこをクリックすればいいですか。', kana: 'はなのいろはどこをくりっくすればいいですか。', zh: '花的颜色要点击哪里才好呢？' },
    };
    const natural: PracticeContent = {
      kind: 'dictation',
      sentence: { jp: 'すみません、空港へはどのバスに乗ればいいですか。', kana: 'すみません、くうこうへはどのばすにのればいいですか。', zh: '请问去机场应该坐哪辆公交车？' },
    };
    let genCount = 0;
    let auditCount = 0;
    const aiFetch = vi.fn<typeof fetch>(async (_url, init) => {
      const body = bodyOf(init!);
      const context = contextOf(init!);
      calls.push({
        system: body.messages[0].content,
        context,
        final: body.messages[2]?.content ?? '',
        temperature: body.temperature,
      });
      if (context.purpose === 'scope-audit') {
        return provider(++auditCount === 1
          ? { valid: false, reason: 'Unnatural collocation: clicking the color of a flower is not a real everyday Japanese sentence.' }
          : { valid: true, reason: '' });
      }
      return provider(++genCount === 1 ? unnatural : natural);
    });

    const { app } = createApp(aiFetch);
    await configureKey(app);
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai-practice/questions',
      payload: { lessonId: 35, kind: 'dictation', clientRequestId: randomUUID() },
    });
    expect(res.statusCode, res.body).toBe(200);
    const payload = res.json<PracticeCurrent>();
    expect(payload.question?.content).toEqual(natural);
    expect(payload.question?.scopeVersion).toBe(2);
    expect(payload.question?.grammarSourceLessonId).toBe(35);

    const firstGen = calls[0]!;
    expect(firstGen.context.scope).toBe('cumulative-up-to-lesson');
    expect(firstGen.context.studiedVocabulary).toContain('バス');
    expect(firstGen.context.studiedVocabulary).toContain('駅');
    expect(firstGen.context.vocabulary.some((w: { word: string }) => w.word === 'クリックします')).toBe(true);
    expect(firstGen.context.studiedGrammar).toHaveLength(34);
    expect(firstGen.context.futureGrammarToAvoid).toHaveLength(15);
    expect(firstGen.context.generationPlan).toHaveProperty('situation');
    expect(firstGen.context.generationPlan).not.toHaveProperty('development');
    expect(firstGen.context.generationPlan).not.toHaveProperty('preferredVocabulary');
    expect(firstGen.final).not.toContain('Every lexical verb in every turn must come from this supplied list');
    expect(firstGen.system).toContain('NATURALNESS FIRST');

    const firstAudit = calls[1]!;
    expect(firstAudit.context.purpose).toBe('scope-audit');
    expect(firstAudit.context.scope).toBe('cumulative-up-to-lesson');
    expect(firstAudit.context.futureGrammarToAvoid).toHaveLength(15);
    expect(firstAudit.system).toContain('UNNATURAL OR IMPLAUSIBLE JAPANESE');

    const retryGen = calls[2]!;
    expect(retryGen.context.repairCandidate).toEqual(unnatural);
    expect(retryGen.context.retry).toContain('Unnatural collocation');
  });

  it('provides dialogue development plan only for dialogue kind', async () => {
    const dialogue: PracticeContent = {
      kind: 'dialogue',
      lines: [
        { jp: 'すみません、この申込書はどこに出せばいいですか。', kana: 'すみません、このもうしこみしょはどこにだせばいいですか。', zh: '请问这份申请表应该交到哪里？' },
        { jp: '一階の受付に出してください。今ならあまり込んでいませんよ。', kana: 'いかいのうけつけにだしてください。いまならあまりこんでいませんよ。', zh: '请交到一楼前台，现在人不太挤。' },
        { jp: '分かりました。写真も一緒に必要ですか。', kana: 'わかりました。しゃしんもいっしょにひつようですか。', zh: '明白了，还需要一起交照片吗？' },
        { jp: 'はい、一枚貼ってから出してください。', kana: 'はい、いちまいはってからだしてください。', zh: '是的，请贴好一张再交。' },
      ],
      questionZh: '申请表应该交到哪里？',
      options: ['一楼前台', '二楼办公室', '邮局', '图书馆'],
      answerIndex: 0,
      explanationZh: '女士明确说明请交到一楼前台。',
    };
    const contexts: Record<string, any>[] = [];
    const aiFetch = vi.fn<typeof fetch>(async (_url, init) => {
      const context = contextOf(init!);
      contexts.push(context);
      return provider(context.purpose === 'scope-audit' ? { valid: true } : dialogue);
    });
    const { app } = createApp(aiFetch);
    await configureKey(app);
    const res = await app.inject({
      method: 'POST',
      url: '/api/ai-practice/questions',
      payload: { lessonId: 35, kind: 'dialogue', clientRequestId: randomUUID() },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(contexts[0].generationPlan).toHaveProperty('situation');
    expect(contexts[0].generationPlan).toHaveProperty('development');
  });

  it('blocks causal ので before lesson 39 and allows it from lesson 39 onward', async () => {
    const withNode: PracticeContent = {
      kind: 'dictation',
      sentence: { jp: '雨が降っているので、タクシーで行きます。', kana: 'あめがふっているので、たくしーでいきます。', zh: '因为在下雨，所以我坐出租车去。' },
    };
    const withoutNode: PracticeContent = {
      kind: 'dictation',
      sentence: { jp: '雨が降っていますから、タクシーで行きます。', kana: 'あめがふっていますから、たくしーでいきます。', zh: '因为在下雨，所以坐出租车去。' },
    };
    let calls35 = 0;
    const aiFetch35 = vi.fn<typeof fetch>(async (_url, init) => {
      const context = contextOf(init!);
      if (context.purpose === 'scope-audit') return provider({ valid: true });
      return provider(++calls35 === 1 ? withNode : withoutNode);
    });
    const app35 = createApp(aiFetch35).app;
    await configureKey(app35);
    const res35 = await app35.inject({
      method: 'POST',
      url: '/api/ai-practice/questions',
      payload: { lessonId: 35, kind: 'dictation', clientRequestId: randomUUID() },
    });
    expect(res35.statusCode, res35.body).toBe(200);
    expect(res35.json<PracticeCurrent>().question?.content).toEqual(withoutNode);
    expect(calls35).toBe(2);

    const aiFetch39 = vi.fn<typeof fetch>(async (_url, init) => {
      const context = contextOf(init!);
      return provider(context.purpose === 'scope-audit' ? { valid: true } : withNode);
    });
    const app39 = createApp(aiFetch39).app;
    await configureKey(app39);
    const res39 = await app39.inject({
      method: 'POST',
      url: '/api/ai-practice/questions',
      payload: { lessonId: 39, kind: 'dictation', clientRequestId: randomUUID() },
    });
    expect(res39.statusCode, res39.body).toBe(200);
    expect(res39.json<PracticeCurrent>().question?.content).toEqual(withNode);
  });

  it('rotates everyday situations when regenerating a duplicate candidate', async () => {
    const first: PracticeContent = {
      kind: 'speaking',
      goalZh: '去机场应该坐哪辆公交车？',
      reference: { jp: '空港へはどのバスに乗ればいいですか。', kana: 'くうこうへはどのばすにのればいいですか。', zh: '去机场应该坐哪辆公交车？' },
    };
    const second: PracticeContent = {
      kind: 'speaking',
      goalZh: '这份申请表交到哪里才好呢？',
      reference: { jp: 'この申込書はどこに出せばいいですか。', kana: 'このもうしこみしょはどこにだせばいいですか。', zh: '这份申请表交到哪里才好呢？' },
    };
    const genPlans: string[] = [];
    let genIndex = 0;
    const aiFetch = vi.fn<typeof fetch>(async (_url, init) => {
      const context = contextOf(init!);
      if (context.purpose === 'scope-audit') return provider({ valid: true });
      genPlans.push(context.generationPlan.situation);
      return provider([first, first, second][genIndex++] ?? second);
    });
    const { app } = createApp(aiFetch);
    await configureKey(app);
    const q1 = await app.inject({ method: 'POST', url: '/api/ai-practice/questions', payload: { lessonId: 35, kind: 'speaking', clientRequestId: randomUUID() } });
    expect(q1.statusCode).toBe(200);
    const q2 = await app.inject({ method: 'POST', url: '/api/ai-practice/questions', payload: { lessonId: 35, kind: 'speaking', clientRequestId: randomUUID() } });
    expect(q2.statusCode, q2.body).toBe(200);
    expect(q2.json<PracticeCurrent>().question?.content).toEqual(second);
    expect(genPlans).toHaveLength(3);
    expect(genPlans[1]).not.toBe(genPlans[2]);
  });

  it('keeps learned-review scope grounded in learned grammar while allowing everyday studied vocabulary', async () => {
    const reviewSentence: PracticeContent = {
      kind: 'dictation',
      sentence: { jp: '天気がよければ、週末に公園へ行きます。', kana: 'てんきがよければ、しゅうまつにこうえんへいきます。', zh: '如果天气好，周末去公园。' },
    };
    const contexts: Record<string, any>[] = [];
    const aiFetch = vi.fn<typeof fetch>(async (_url, init) => {
      const context = contextOf(init!);
      contexts.push(context);
      return provider(context.purpose === 'scope-audit' ? { valid: true } : reviewSentence);
    });
    const { app } = createApp(aiFetch);
    await configureKey(app);
    expect((await app.inject({
      method: 'POST',
      url: '/api/attempts',
      payload: { lessonId: 35, itemId: getLesson(35)!.speaking[0].id, result: 'again', answer: '天気がよければ、海へ行きます。' },
    })).statusCode).toBe(200);

    const res = await app.inject({
      method: 'POST',
      url: '/api/ai-practice/questions',
      payload: { lessonId: 0, review: true, kind: 'dictation', clientRequestId: randomUUID() },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(contexts[0].scope).toBe('learned-review');
    expect(contexts[0].allowedGrammar.length).toBeGreaterThan(0);
    expect(contexts[0].studiedVocabulary).toContain('公園');
    expect(contexts[0].futureGrammarToAvoid).toHaveLength(15);
  });

  it('preserves practiceNearDuplicate behavior for shared grammar endings', () => {
    const grammar = getLesson(35)!.grammar;
    const a: PracticeContent = { kind: 'dictation', sentence: { jp: '駅へはどのバスに乗ればいいですか。', kana: 'えきへはどのばすにのればいいですか。', zh: '去车站坐哪辆公交车好？' } };
    const b: PracticeContent = { kind: 'dictation', sentence: { jp: '申込書はどこに出せばいいですか。', kana: 'もうしこみしょはどこにだせばいいですか。', zh: '申请表交到哪里好？' } };
    expect(practiceNearDuplicate(a, b, grammar)).toBe(false);
  });
});

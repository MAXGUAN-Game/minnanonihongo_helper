import { createHash, randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getLesson } from '../content';
import { checkVerb, lookupVerb, promptFor } from '../content/verbs';
import type { PracticeAttempt, PracticeQuestion } from '../shared/ai-practice';
import { retryInput, type Draw, type Mistake, type Replay, type Source } from '../shared/mistakes';
import { practiceOutcome } from '../shared/practice-outcome';
import { validKatakanaAnswer } from '../shared/practice-rank';
import type { VerbRow } from '../shared/verbs';
import { ApiError, type Backup } from './schemas';
import type { Store } from './store';

const stale = () => new ApiError(409,'STALE_DRAW','本轮已结束，请刷新错题集。');
function mistakeId(source:Source, question?:PracticeQuestion, verb?:VerbRow) {
  let identity:unknown;
  switch(source.type) {
    case 'listen': identity = [source.lessonId,source.itemId]; break;
    case 'kana': identity = [source.mode,source.prompt]; break;
    case 'verb': identity = [verb!.wordId,verb!.given]; break;
    case 'ai': {
      const q = question!, c = q.content;
      identity = [q.topic ?? (q.review ? 'review' : q.lessonId), c.kind, source.mode,
        c.kind === 'vocabulary' ? c.wordId : q.topic ? (c.kind === 'dictation' ? c.sentence.jp : c.kind === 'speaking' ? c.goalZh : q.id) : q.id];
    }
  }
  return createHash('sha256').update(JSON.stringify([source.type,identity])).digest('hex');
}
function add(store:Store, source:Source, question?:PracticeQuestion, verb?:VerbRow) {
  const id = mistakeId(source,question,verb);
  if (!store.get('mistakes',id)) store.save('mistakes',id,{id,source});
}
export function addVerbMistake(store:Store, row:VerbRow) {
  add(store,{type:'verb',questionId:row.id},undefined,row);
}
export function recordFirst(store:Store,id:string,source:Extract<Source,{type:'listen'|'kana'}>,correct:boolean) {
  const prior = store.get<{source:Source}>('first_answers',id);
  if (prior) {
    if (mistakeId(prior.source) !== mistakeId(source)) throw stale();
    return;
  }
  store.save('first_answers',id,{id,source,correct});
  if (!correct) add(store,source);
}

function current(store:Store,id:string) {
  const draw = store.get<Draw>('draws','current');
  if (!draw || draw.id !== id || draw.first === true) throw stale();
  const item = store.get<Mistake>('mistakes',draw.key);
  if (!item) throw stale();
  return {draw,source:item.source};
}
function finish(store:Store,id:string,correct:boolean|undefined,attempt?:PracticeAttempt) {
  const {draw} = current(store,id);
  const removed = draw.first === undefined && correct === true;
  if (removed) store.db.prepare('DELETE FROM mistakes WHERE id=?').run(draw.key);
  store.save('draws','current',{...draw,first:draw.first ?? correct,attempt});
  return removed;
}

// A replay uses its own ID, so the original question, position and rank remain untouched.
export function replayQuestion(store:Store,id:string,mode:'text'|'audio'):PracticeQuestion | undefined {
  const draw = store.get<Draw>('draws','current');
  if (draw?.id !== id) return;
  const {source} = current(store,id);
  if (source.type !== 'ai' || source.mode !== mode) throw new ApiError(400,'INVALID_MODE','请使用原题的答题方式。');
  return {...store.get<PracticeQuestion>('ai_questions',source.questionId)!,id};
}
export function saveAssessment(store:Store,question:PracticeQuestion,attempt:PracticeAttempt) {
  return store.db.transaction(() => {
    const outcome = practiceOutcome(attempt);
    if (!store.get('ai_questions',question.id)) {
      finish(store,question.id,outcome === undefined ? undefined : outcome !== 'retry',attempt);
    } else {
      if (outcome === 'retry' && !store.practiceAttempts(question.id).some(a => practiceOutcome(a))) {
        add(store,{type:'ai',questionId:question.id,mode:attempt.inputMode ?? 'text'},question);
      }
      store.save('ai_attempts',attempt.id,attempt);
    }
    return attempt;
  })();
}

function listening(source:Extract<Source,{type:'listen'}>) {
  return getLesson(source.lessonId)?.listening.find(item=>item.id === source.itemId);
}
function taskFor(store:Store,draw:Draw):Replay['task'] {
  const {source} = current(store,draw.id);
  switch(source.type) {
    case 'kana': return source;
    case 'listen': return {type:'listen',item:listening(source)!,lessonId:source.lessonId};
    case 'verb': return {type:'verb',question:promptFor(store.get<VerbRow>('verbs',source.questionId)!)};
    case 'ai': return {type:'ai',question:replayQuestion(store,draw.id,source.mode)!,mode:source.mode};
  }
}
export function registerMistakes(app:FastifyInstance,store:Store) {
  app.post('/api/mistakes/draw',request => {
    const {previous} = z.object({previous:z.uuid().optional()}).strict().parse(request.body);
    const pool = store.all<Mistake>('mistakes');
    if (!pool.length) return Promise.resolve({count:0});
    let draw = store.get<Draw>('draws','current');
    if (!draw || draw.first === true || draw.id === previous) {
      const choices = pool.length > 1 ? pool.filter(item=>item.id !== draw?.key) : pool;
      draw = {id:randomUUID(),key:choices[Math.floor(Math.random()*choices.length)].id};
      store.save('draws','current',draw);
    }
    return Promise.resolve({count:pool.length,draw,task:taskFor(store,draw)});
  });
  app.post('/api/mistakes/answer',async request => {
    const {id,answer} = retryInput.parse(request.body);
    const {source} = current(store,id);
    let correct:boolean, feedback:string|undefined;
    let result;
    if (source.type === 'verb' && typeof answer !== 'string') {
      result = checkVerb(store.get<VerbRow>('verbs',source.questionId)!,answer);
      if (!result) throw new ApiError(400,'INCOMPLETE','请填写所有适用的变形。');
      correct = result.correct;
    } else if (source.type === 'kana' && typeof answer === 'string') {
      correct = validKatakanaAnswer({...source,answer});
      feedback = source.meaning;
    } else if (source.type === 'listen' && typeof answer === 'string' && /^[012]$/.test(answer)) {
      const item = listening(source)!;
      correct = item.answer === Number(answer);
      feedback = item.explanation;
    } else throw new ApiError(400,'INVALID_MODE','请使用原题的答题方式。');
    const removed = store.db.transaction(()=>finish(store,id,correct))();
    return {correct,result,feedback,removed,count:store.all('mistakes').length};
  });
}

export function validatePracticeBackup(backup:Backup) {
  if (backup.version !== 4) return;
  const invalid = () => { throw new ApiError(400,'INVALID_BACKUP','动词或错题记录与原题不匹配。'); };
  const verbs = new Map(backup.verbs.map(row=>[row.id,row]));
  const questions = new Map(backup.aiQuestions.map(q=>[q.id,q]));
  const keys = new Map(backup.mistakes.map(m=>[m.id,m.source]));
  const failed = new Set(backup.firstAnswers.filter(a=>!a.correct).map(a=>mistakeId(a.source)));
  const firstGraded = new Map<string,PracticeAttempt>();
  for (const attempt of backup.aiAttempts) {
    if (practiceOutcome(attempt) && !firstGraded.has(attempt.questionId)) firstGraded.set(attempt.questionId,attempt);
  }
  if (verbs.size !== backup.verbs.length || keys.size !== backup.mistakes.length ||
      new Set(backup.firstAnswers.map(a=>a.id)).size !== backup.firstAnswers.length ||
      backup.verbs.filter(row=>row.status === 'current').length > 1 ||
      backup.verbs.filter(row=>row.status === 'queued').length > 5 ||
      backup.verbs.slice(0,-36).some(row=>row.status!=='past')) invalid();
  for (const row of backup.verbs) {
    try { lookupVerb(row); } catch { invalid(); }
    if ((row.last !== undefined) !== (row.first !== undefined) || (row.last && checkVerb(row,row.last)?.correct !== row.passed) ||
        (!row.last && row.passed) || (row.first && !row.passed) || (row.status === 'queued' && row.last)) invalid();
  }
  for (const {source} of [...backup.firstAnswers,...backup.mistakes]) {
    if (source.type === 'listen' && !listening(source)) invalid();
    if (source.type === 'kana' && !validKatakanaAnswer({...source,answer:source.prompt})) invalid();
  }
  for (const {id,source} of backup.mistakes) {
    const question = source.type === 'ai' ? questions.get(source.questionId) : undefined;
    const verb = source.type === 'verb' ? verbs.get(source.questionId) : undefined;
    if (source.type === 'ai') {
      const initial = firstGraded.get(source.questionId);
      if (!question || practiceOutcome(initial)!=='retry' || (initial?.inputMode ?? 'text')!==source.mode ||
          (question.content.kind === 'dialogue' && source.mode !== 'text')) invalid();
    }
    if ((source.type==='listen' || source.type==='kana') && !failed.has(id)) invalid();
    if (source.type === 'verb' && verb?.first !== false) invalid();
    if (mistakeId(source,question,verb) !== id) invalid();
  }
  for (const draw of backup.draws) {
    const source = keys.get(draw.key);
    if (draw.first!==true && draw.attempt && (source?.type!=='ai' ||
        draw.attempt.kind!==questions.get(source.questionId)?.content.kind || source.mode!==draw.attempt.inputMode)) invalid();
    if ((draw.first !== true && !keys.has(draw.key)) || questions.has(draw.id) ||
        (draw.attempt && (draw.attempt.questionId !== draw.id || 'recordingId' in draw.attempt))) invalid();
  }
}

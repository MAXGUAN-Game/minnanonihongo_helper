import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { lessons } from '../src/content';
import { reviewCards } from '../src/content/review-uses';
import { grammarCoverage } from '../src/content/grammar-coverage';
import { checkVerb, lookupVerb, verbBank } from '../src/content/verbs';
import { forms, type VerbRow } from '../src/shared/verbs';
import type { PracticeAttempt, PracticeQuestion } from '../src/shared/ai-practice';
import { specialBank, specialGrammar } from '../src/shared/special-practice';
import { buildApp } from '../src/server/app';
import { Store } from '../src/server/store';
import { questionFingerprints } from '../src/server/ai-practice';
import { saveAssessment, replayQuestion } from '../src/server/mistakes';

const offline = async()=>{ throw Error('Test network disabled'); };
const cleanup:Array<()=>Promise<void>>=[];
afterEach(async()=>{while(cleanup.length) await cleanup.pop()!();});
function fixture(aiFetch:typeof fetch=offline) {
  const dataDir=mkdtempSync(path.join(tmpdir(),'revision-'));
  const store=new Store(dataDir);
  const app=buildApp({dataDir,aiFetch,voiceFetch:offline,audioFetch:offline});
  cleanup.push(async()=>{await app.close();store.close();rmSync(dataDir,{recursive:true,force:true});});
  async function request(url:string,payload:object={},status=200) {
    const response=await app.inject({method:'POST',url:'/api/'+url,payload});
    expect(response.statusCode,response.body.slice(0,180)).toBe(status);
    return response.json();
  }
  return {store,request,backup:async()=>(await app.inject('/api/backup')).json()};
}
function solution(row:VerbRow) {
  const v=lookupVerb(row);
  return {selected:row.given,values:Object.fromEntries(v.available.filter(f=>f!==row.given).map(f=>[f,v.kana[forms.indexOf(f)]]))};
}

describe('textbook review',()=>{
  it('covers every inventory item in its original lesson with notes and labelled examples',()=>{
    expect(lessons).toHaveLength(50);
    for(const lesson of lessons) {
      const cards=reviewCards(lesson);
      expect(cards.flatMap(c=>c.topics).sort()).toEqual(grammarCoverage[lesson.id].map(([topic])=>topic).sort());
      for(const {card,uses,topics} of cards) {
        expect(card.explanation.trim()).toBeTruthy();
        expect(uses.length).toBeGreaterThanOrEqual(Math.max(1,topics.length));
        for(const {label,example} of uses) expect([label,example.jp,example.kana,example.zh].every(s=>s.trim())).toBe(true);
      }
    }
    expect(reviewCards(lessons[31]).flatMap(c=>c.topics)).toHaveLength(6);
    expect(reviewCards(lessons[45]).flatMap(c=>c.uses).some(u=>/たところ/.test(u.example.jp))).toBe(true);
  });
});

describe('verb practice',()=>{
  it('checks every available prompt and its kana answers, including irregular verbs',()=>{
    const bank=verbBank();
    expect(bank).toHaveLength(297);
    expect(new Set(bank.map(v=>v.id)).size).toBe(bank.length);
    for(const verb of bank) for (const given of verb.available) {
      const row:VerbRow={id:crypto.randomUUID(),given,wordId:verb.id,status:'current',passed:false,local:true};
      expect(checkVerb(row,solution(row))?.correct).toBe(true);
    }
    const find=(plain:string)=>bank.find(v=>v.written[1]===plain)!;
    expect(find('行く').written).toEqual(['行きます','行く','行かない','行って','行った','行ける','行こう','行け','行くな','行けば']);
    expect(find('来る').kana).toEqual(['きます','くる','こない','きて','きた','こられる','こよう','こい','くるな','くれば']);
    expect(find('着る').kana[2]).toBe('きない');
    expect(find('ある').written[2]).toBe('ない');
    expect(find('ある').omitted).toContain('可能形');
    expect(find('勉強する').written[5]).toBe('勉強できる');
    expect(find('泳ぐ').written[4]).toBe('泳いだ');
    expect(find('買う').written[2]).toBe('買わない');
    expect(find('くれる').written[7]).toBe('くれ');
  });
  it('limits AI to verified choices, refills and resumes a single active question',async()=>{
    let calls=0;
    const {store,request,backup}=fixture(async(_,init)=>{
      calls++;
      const {choices,count}=JSON.parse(JSON.parse(String(init?.body)).messages[1].content);
      const picks=choices.slice(0,count).map((c:{wordId:string})=>({wordId:c.wordId,given:'て形'}));
      return Response.json({choices:[{message:{content:JSON.stringify({picks})},finish_reason:'stop'}]});
    });
    store.setKey('sk-local-browser-fixture');
    let {question}=await request('verb-practice/draw');
    expect(question.local).toBe(false);
    for(let i=0;i<8;i++) {
      const previous=question.id;
      const draws=await Promise.all([request('verb-practice/draw',{previous}),request('verb-practice/draw',{previous})]);
      expect(draws[0]).toEqual(draws[1]);
      question=draws[0].question;
      await request('verb-practice/prefetch');
    }
    expect(calls).toBeGreaterThan(1);
    const {verbs}=await backup();
    expect(new Set(verbs.map((v:VerbRow)=>v.wordId)).size).toBe(verbs.length);
  });
  it('preserves the first miss through correction, restore and retry until a clean new draw',async()=>{
    const {request,backup,store}=fixture();
    const {question}=await request('verb-practice/draw');
    expect(question.local).toBe(true);
    const row=store.get<VerbRow>('verbs',question.id)!;
    const answer=solution(row);
    const wrong={...answer,values:{...answer.values,[Object.keys(answer.values)[0]]:'×'}};
    const id=row.id;
    await request('verb-practice/answer',{id,answer:{selected:row.given,values:{}}},400);
    expect((await request('mistakes/draw')).count).toBe(0);
    await request('verb-practice/answer',{id,answer:wrong});
    await request('verb-practice/answer',{id,answer});
    expect(store.verbCount()).toBe(1);
    const first=await request('mistakes/draw');
    expect(first.task.question).toEqual(question);
    await request('mistakes/answer',{id:first.draw.id,answer:wrong});
    const snapshot=await backup();
    await request('restore',{backup:{...snapshot,verbs:[]}},400);
    await request('restore',{backup:snapshot});
    expect((await request('mistakes/draw')).draw.first).toBe(false);
    expect((await request('mistakes/answer',{id:first.draw.id,answer})).removed).toBe(false);
    const next=await request('mistakes/draw',{previous:first.draw.id});
    await request('mistakes/answer',{id:first.draw.id,answer},409);
    expect((await request('mistakes/answer',{id:next.draw.id,answer})).count).toBe(0);
    expect(store.verbCount()).toBe(1);
    const {verbs,mistakes,draws,firstAnswers,...legacy}=snapshot;
    await request('restore',{backup:legacy});
    expect(await request('mistakes/draw')).toEqual({count:0});
  });
});

describe('mistake pool',()=>{
  it('tracks only first errors, deduplicates identical kana and rotates across sources',async()=>{
    const {request,backup}=fixture();
    const kana={id:crypto.randomUUID(),mode:'kana',prompt:'ア',report:true};
    await request('katakana/complete',{...kana,answer:'イ'});
    await request('katakana/complete',{...kana,answer:'あ'});
    await request('katakana/complete',{...kana,id:crypto.randomUUID(),answer:'ウ'});
    const item=lessons[0].listening[0];
    const params={roundId:crypto.randomUUID(),lessonId:1,itemId:item.id,result:'again'};
    await request('attempts',{...params,choice:item.answer});
    await request('attempts',{...params,choice:(item.answer+1)%3});
    expect((await backup()).mistakes).toHaveLength(1);
    await request('attempts',{...params,roundId:crypto.randomUUID(),choice:(item.answer+1)%3});
    const first=await request('mistakes/draw');
    expect(first.count).toBe(2);
    const second=await request('mistakes/draw',{previous:first.draw.id});
    expect(second.task.type).not.toBe(first.task.type);
    await request('restore',{backup:await backup()});
    for(let i=0;i<2;i++) {
      const {task,draw}=await request('mistakes/draw');
      const answer=task.type==='kana'?'あ':String(item.answer);
      expect((await request('mistakes/answer',{id:draw.id,answer})).removed).toBe(true);
    }
  });
  it('replays AI dictation without modifying original progress or accepting a mode switch',async()=>{
    const {store,request,backup}=fixture();
    const grammar=lessons[0].grammar[0];
    const content={kind:'dictation' as const,sentence:grammar.examples[0]};
    const question:PracticeQuestion={id:crypto.randomUUID(),lessonId:1,grammarSourceLessonId:1,grammarId:grammar.id,
      grammarTitle:grammar.title,content,fingerprints:questionFingerprints(content),model:'fixture',createdAt:new Date().toISOString()};
    store.save('ai_questions',question.id,question);
    saveAssessment(store,question,{id:crypto.randomUUID(),lessonId:1,kind:'dictation',questionId:question.id,answer:'違う',
      correct:false,feedbackZh:'重试',inputMode:'text',createdAt:question.createdAt,usedHint:false,latencyMs:1});
    const {draw}=await request('mistakes/draw');
    expect(()=>replayQuestion(store,draw.id,'audio')).toThrow();
    await request('ai-practice/questions/'+draw.id+'/answer',{clientAttemptId:crypto.randomUUID(),answer:content.sentence.jp});
    expect((await backup()).aiAttempts).toHaveLength(1);
    expect(await request('mistakes/draw')).toEqual({count:0});
    await request('restore',{backup:await backup()});
  });
  it.each(['review','special'] as const)('keeps %s questions independent and persists the original audio mode',async scope=>{
    const {store,request,backup}=fixture();
    const special=scope==='special';
    const grammar=special?specialGrammar('time'):lessons[0].grammar[0];
    const content={kind:'dictation' as const,sentence:special?specialBank('time')[0]:grammar.examples[0]};
    const question:PracticeQuestion={id:crypto.randomUUID(),lessonId:0,grammarSourceLessonId:special?0:1,
      ...(special?{topic:'time' as const}:{review:true as const}),grammarId:grammar.id,grammarTitle:grammar.title,
      content,fingerprints:special?[]:questionFingerprints(content),model:'fixture',createdAt:new Date().toISOString()};
    store.save('ai_questions',question.id,question);
    const attempt:PracticeAttempt={id:crypto.randomUUID(),lessonId:0,topic:question.topic,review:question.review,
      kind:'dictation',questionId:question.id,answer:'違う',correct:false,feedbackZh:'重试',inputMode:'audio',
      createdAt:question.createdAt,usedHint:false,latencyMs:1};
    saveAssessment(store,question,attempt);
    const {draw}=await request('mistakes/draw');
    await request('ai-practice/questions/'+draw.id+'/answer',{clientAttemptId:crypto.randomUUID(),answer:content.sentence.jp},400);
    const retry=replayQuestion(store,draw.id,'audio')!;
    saveAssessment(store,retry,{...attempt,id:crypto.randomUUID(),questionId:draw.id});
    await request('restore',{backup:await backup()});
    expect((await request('mistakes/draw')).task.mode).toBe('audio');
    expect((await backup()).aiAttempts).toHaveLength(1);
  });
  it.each(['audio','text'] as const)('uses strict 90%% and ignores uncertain audio for %s',async mode=>{
    const {store,request}=fixture();
    const grammar=lessons[0].grammar[0],reference=grammar.examples[0];
    const question:PracticeQuestion={id:crypto.randomUUID(),lessonId:1,grammarSourceLessonId:1,grammarId:grammar.id,
      grammarTitle:grammar.title,content:{kind:'speaking',goalZh:reference.zh,reference},fingerprints:[],model:'fixture',createdAt:new Date().toISOString()};
    store.save('ai_questions',question.id,question);
    function score(q:PracticeQuestion,points:number|null) {
      const attempt:PracticeAttempt={id:crypto.randomUUID(),lessonId:1,questionId:q.id,kind:'speaking',inputMode:mode,
        totalScore:mode==='audio'?points:null,usedHint:false,latencyMs:1,createdAt:question.createdAt,
        ...(mode==='text'?{answer:reference.jp}:{}),result:{text:reference.jp,reference,meaningScore:40,
          grammarScore:mode==='text'?points!-40:30,targetGrammarUsed:true,pronunciationScore:mode==='text'||points===null?null:points-70,
          grammarFeedbackZh:'反馈',summaryZh:'反馈',corrections:[],pronunciation:{status:mode==='text'||points===null?'uncertain':'clear',feedbackZh:'反馈',issues:[]}}};
      saveAssessment(store,q,attempt);
    }
    const threshold=mode==='audio'?90:63;
    if(mode==='audio') score(question,null);
    expect((await request('mistakes/draw')).count).toBe(0);
    score(question,threshold);
    const {draw}=await request('mistakes/draw');
    const replay=replayQuestion(store,draw.id,mode)!;
    if(mode==='audio') score(replay,null);
    score(replay,threshold+1);
    expect((await request('mistakes/draw')).count).toBe(0);
  });
});

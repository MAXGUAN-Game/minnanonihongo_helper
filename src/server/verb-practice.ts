import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { checkVerb, promptFor, verbBank } from '../content/verbs';
import { formSchema, verbAnswer, type VerbRow } from '../shared/verbs';
import { requestJson, withDeadline } from './ai-practice';
import { addVerbMistake } from './mistakes';
import { ApiError } from './schemas';
import type { Store } from './store';

type Serialize = <T>(key:string,task:()=>Promise<T>|T)=>Promise<T>;
function recent(store:Store) {
  return (store.db.prepare('SELECT value FROM verbs ORDER BY rowid DESC LIMIT 36').all() as {value:string}[])
    .map(row=>JSON.parse(row.value) as VerbRow);
}
function state(row:VerbRow) {
  return {question:promptFor(row),last:row.last,result:row.last ? checkVerb(row,row.last) : undefined};
}
export function registerVerbs(app:FastifyInstance,store:Store,aiFetch:typeof fetch,serialized:Serialize) {
  async function refill() {
    const history = recent(store);
    const count = 5-history.filter(row=>row.status === 'queued').length;
    if (count <= 0) return;
    const choices = verbBank().filter(v=>!history.some(row=>row.wordId===v.id))
      .map(v=>({v,order:Math.random()})).sort((a,b)=>a.order-b.order).slice(0,20)
      .map(({v})=>({wordId:v.id,verb:v.written[1],forms:v.available}));
    const apiKey = store.getKey(), model = store.settings().model;
    let local = false;
    let picks;
    try {
      const raw = await withDeadline(12000,signal=>requestJson(aiFetch,apiKey,model,
        '从候选词中选择count个不同的动词，均衡覆盖不同活用和难度。每词从其forms中任选一种题面，尽量多样。仅返回JSON {"picks":[{"wordId":"候选ID","given":"形态名"}]}。',
        {count,choices},signal));
      picks = z.object({picks:z.array(z.object({wordId:z.string(),given:formSchema})).length(count)
        .refine(list=>new Set(list.map(p=>p.wordId)).size===count && list.every(p=>choices.some(c=>c.wordId===p.wordId && c.forms.includes(p.given))))}).parse(raw).picks;
    } catch {
      local = true;
      picks = choices.slice(0,count).map(c=>({wordId:c.wordId,given:c.forms[Math.floor(Math.random()*c.forms.length)]}));
    }
    const batch = picks;
    store.db.transaction(()=>{
      for (const pick of batch) {
        const row:VerbRow = {...pick,id:randomUUID(),status:'queued',local,passed:false};
        store.save('verbs',row.id,row);
      }
    })();
  }
  app.post('/api/verb-practice/prefetch',async ()=>serialized('verb-queue',async()=>{
    if (recent(store).filter(row=>row.status==='queued').length <= 2) await refill();
    return {ready:true};
  }));
  app.post('/api/verb-practice/draw',async request=>{
    const {previous} = z.object({previous:z.uuid().optional()}).strict().parse(request.body);
    return serialized('verb-draw',async()=>{
      const current = recent(store).find(row=>row.status === 'current');
      if (current && current.id !== previous) return state(current);
      if (!recent(store).some(row=>row.status==='queued')) await serialized('verb-queue',refill);
      return store.db.transaction(()=>{
        const next = recent(store).filter(row=>row.status==='queued').at(-1)!;
        if (current) store.save('verbs',current.id,{...store.get<VerbRow>('verbs',current.id),status:'past'});
        next.status = 'current';
        store.save('verbs',next.id,next);
        return state(next);
      })();
    });
  });
  app.post('/api/verb-practice/answer',async request=>{
    const {id,answer} = z.object({id:z.uuid(),answer:verbAnswer}).strict().parse(request.body);
    const row = store.get<VerbRow>('verbs',id);
    if (row?.status !== 'current') throw new ApiError(409,'STALE_VERB','题目已更换，请刷新。');
    if (row.passed) return checkVerb(row,row.last!);
    const result = checkVerb(row,answer);
    if (!result) throw new ApiError(400,'INCOMPLETE','请填写所有适用的变形。');
    store.db.transaction(()=>{
      if (row.first === undefined && !result.correct) addVerbMistake(store,row);
      store.save('verbs',id,{...row,first:row.first ?? result.correct,last:answer,passed:result.correct});
    })();
    return result;
  });
}

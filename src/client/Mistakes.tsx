import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle } from 'lucide-react';
import type { Replay, RetryResult } from '../shared/mistakes';
import type { PracticeAttempt } from '../shared/ai-practice';
import { practiceOutcome } from '../shared/practice-outcome';
import { Button, Heading, Sentence } from './ui';
import { AudioControls } from './AudioControls';
import { AudioAnswer } from './AudioAnswer';
import { AISpeaking, PracticeReference, PracticeScoreFeedback } from './AIPractice';
import { VerbCard } from './VerbPractice';
import { localize } from './i18n';
import { post } from './api';
import { useTranslation } from './preferences';
import type { Speech } from './speech';

type Props = {speech:Speech; notice:(message:string)=>void; furigana:boolean};
export function Mistakes(props:Props) {
  const t = useTranslation();
  const [state,setState]=useState<Replay>();
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const pending=useRef(false);
  async function draw(previous?:string) {
    if (pending.current) return;
    pending.current=true; setLoading(true); setError(''); props.speech.stop();
    try { setState(await post<Replay>('/mistakes/draw',{previous})); window.scrollTo(0,0); }
    catch(e) {setError((e as Error).message);}
    finally {setLoading(false);pending.current=false;}
  }
  useEffect(()=>{void draw();},[]);
  return <>
    <Heading eyebrow={t('复习','復習','Review')} title={t('错题集','間違いノート','Mistakes')}
      description={t('随机重做原题。本轮第一次答对即可移除，订正后保留到下次。','ランダムに復習。初回正解で削除、訂正した問題は次回も復習します。','Random review. Only a correct first try clears a question.')}/>
    {loading && <p role="status">{t('正在抽题……','出題中…','Drawing a question…')}</p>}
    {error && <div role="alert">{localize(error)} <Button onClick={()=>void draw()}>{t('重试','再試行','Retry')}</Button></div>}
    {state?.count===0 && <section className="study-card mistakes-empty" role="status"><CheckCircle size={42}/><h2>{t('太棒了当前没有错题','すばらしい！今は間違えた問題がありません','Great work! No mistakes to review.')}</h2></section>}
    {state?.task && state.draw && state.count>0 && <Round key={state.draw.id} {...props} state={state} loading={loading}
      next={()=>void draw(state.draw?.id)} clear={()=>void draw()}/>}
  </>;
}

function Round({state,loading,next,clear,speech,furigana,notice}:Props & {state:Replay;loading:boolean;next:()=>void;clear:()=>void}) {
  const t=useTranslation();
  const task=state.task!, draw=state.draw!;
  const [attempt,setAttempt]=useState(draw.attempt);
  const [result,setResult]=useState<RetryResult>();
  const [first,setFirst]=useState(draw.first);
  const [value,setValue]=useState(attempt?.answer ?? '');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const q=task.type==='ai'?task.question:undefined;
  const content=q?.content;
  const audio=task.type==='ai' && task.mode==='audio';
  const dialogue=task.type==='listen'?task.item:content?.kind==='dialogue'?content:undefined;
  const locked=loading||busy||first===true;
  const count=result?.count ?? state.count-Number(first===true);
  function assessed(answer:PracticeAttempt) {
    setAttempt(answer);
    const outcome=practiceOutcome(answer);
    if (outcome && first===undefined) {
      setFirst(outcome!=='retry');
      if (outcome!=='retry' && state.count===1) clear();
    }
  }
  function checked(response:RetryResult) {
    setFirst(prior=>prior??response.correct);
    setResult(response);
    if (!response.count) clear();
  }
  async function submit(answer:string) {
    if(locked||!answer.trim()) return;
    setBusy(true); setError('');
    try {
      if(q) assessed(await post<PracticeAttempt>('/ai-practice/questions/'+draw.id+'/answer',{answer,clientAttemptId:crypto.randomUUID()}));
      else checked(await post<RetryResult>('/mistakes/answer',{id:draw.id,answer}));
    } catch(e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const lines=dialogue?.lines ?? (content?.kind==='dictation'?[content.sentence]:[]);
  const outcome=practiceOutcome(attempt);
  const correct=outcome?outcome!=='retry':result?.correct;
  const sourceId='mistake-'+draw.id;
  return <>
    <div className="study-navigation">
      <span>{t('剩余','残り','Remaining')} {count}</span>
      <strong role="status">{first===undefined?'':first?t('已移除','削除しました','Cleared'):t('本题保留，下次再试','次回も復習','Kept for another round')}</strong>
      <Button secondary disabled={busy||loading} onClick={next}>{t('下一题','次の問題','Next')}<ArrowRight size={18}/></Button>
    </div>
    {task.type==='verb'?<VerbCard state={{question:task.question}} next={next} locked={loading} onBusy={setBusy} submit={async answer=>{
      const response=await post<RetryResult>('/mistakes/answer',{id:draw.id,answer});
      checked(response);return response.result!;
    }}/>:<section className="study-card" data-outcome={correct===undefined?undefined:correct?'pass':'retry'}>
      {task.type==='kana' && <h2 className="kana-prompt" lang="ja">{task.prompt}</h2>}
      {content?.kind==='vocabulary' && <><h2 lang="ja">{content.word}</h2><p>{content.reading} · {localize(content.meaning)}</p></>}
      {content?.kind==='speaking' && <h2>{localize(content.goalZh)}</h2>}
      {lines.length>0 && <AudioControls speech={speech} sourceId={sourceId} onPlay={()=>speech.say(lines,'ja-JP',1,sourceId,dialogue?lines.map((_,i)=>i%2?'dialogue-b':'dialogue-a'):undefined)}/>}
      {dialogue ? <>
        <h3>{localize('questionZh' in dialogue?dialogue.questionZh:dialogue.question)}</h3>
        <div className="answer-choices">{dialogue.options.map((option,i)=><button key={i} disabled={locked}
          className={value===String(i)&&correct!==undefined?correct?'correct':'try-again':''}
          onClick={()=>{setValue(String(i));void submit(String(i));}}><span>{String.fromCharCode(65+i)}</span>{localize(option)}</button>)}</div>
      </>:audio && q ? content?.kind==='speaking' ?
        <AISpeaking question={q} initial={attempt??null} speech={speech} notice={notice} furigana={furigana} suspended={loading||first===true} onBusy={setBusy} onResult={assessed}/> :
        <AudioAnswer questionId={draw.id} speech={speech} notice={notice} suspended={loading||first===true} onBusy={setBusy} onResult={assessed}/> :
        <form className="retry-form" onSubmit={e=>{e.preventDefault();void submit(value);}}>
          <label>{task.type==='kana'?t('平假名或片假名','ひらがな・カタカナ'):content?.kind==='vocabulary'?t('用这个词造一个句子','この単語で文を作ってください'):content?.kind==='dictation'?t('写出你听到的内容','聞いた内容を書いてください','Write what you hear'):t('用日语写出你的回答','日本語で回答を書いてください')}
            <input lang="ja" autoComplete="off" readOnly={locked} maxLength={task.type==='kana'?100:2000} value={value}
              onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&(e.nativeEvent.isComposing||e.keyCode===229||e.repeat))e.preventDefault();}}/>
          </label><Button type="submit" disabled={locked||!value.trim()}>{t('提交答案','回答する','Check answer')}</Button>
        </form>}
      {error && <p role="alert">{localize(error)}</p>}
      {correct!==undefined && <div role="status" className={'answer-feedback '+(correct?'success':'')}>
        <strong>{correct?t('正确','正解','Correct'):t('请再试一次','もう一度試してください','Try again')}</strong> {localize(attempt && attempt.kind!=='speaking'?attempt.feedbackZh:result?.feedback??'')}
      </div>}
      {attempt?.kind==='speaking' && !audio && q && <><PracticeScoreFeedback attempt={attempt}/><PracticeReference question={q} attempt={attempt} speech={speech} furigana={furigana}/></>}
      {attempt?.kind==='vocabulary' && attempt.reference && <Sentence example={attempt.reference} speech={speech} furigana={furigana}/>}
      {correct!==undefined && lines.map((line,i)=><Sentence key={i} example={line} speech={speech} furigana={furigana}/>)}
    </section>}
  </>;
}

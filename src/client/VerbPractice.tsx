import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { forms, type Form, type VerbAnswer, type VerbResult, type VerbState } from '../shared/verbs';
import { Button, Heading } from './ui';
import { usePreferences, useTranslation, setPreferences } from './preferences';
import { SpecialRank } from './RankProgress';
import { post } from './api';
import { localize } from './i18n';

const english = ['Polite','Dictionary','Negative','Te-form','Past','Potential','Volitional','Imperative','Prohibitive','Conditional'];
export function VerbCard({state,submit,next,locked=false,onBusy}:{
  state:VerbState; submit:(input:VerbAnswer)=>Promise<VerbResult>; next:()=>void; locked?:boolean; onBusy?:(busy:boolean)=>void;
}) {
  const t = useTranslation();
  const preferences = usePreferences();
  const label = (f:Form)=>t(f,f === '辞书形' ? '辞書形' : f,english[forms.indexOf(f)]);
  const {question:q,last} = state;
  const [selected,select] = useState<Form|''>(last?.selected ?? '');
  const [values,change] = useState<VerbAnswer['values']>(last?.values ?? {});
  const [result,setResult] = useState(state.result);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const selectRef = useRef<HTMLSelectElement>(null);
  const refs = useRef(new Map<Form,HTMLInputElement>());
  const timer = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const active = useRef(true);
  const editable = forms.filter(f=>f!==selected && !q.omitted.includes(f));
  const changingForm = useRef(false);
  useLayoutEffect(()=>{
    if (!changingForm.current) return;
    changingForm.current=false;
    refs.current.get(editable[0])?.focus();
  },[selected]);
  useEffect(()=>{
    active.current=true;
    selectRef.current?.focus({preventScroll:true});
    return ()=>{active.current=false;clearTimeout(timer.current);};
  },[]);
  useEffect(()=>{ if (locked || !preferences.autoAdvanceOnEnter) clearTimeout(timer.current); },[locked,preferences.autoAdvanceOnEnter]);
  async function grade(auto=false) {
    if (busy || locked || !selected) return;
    if (result?.correct) { next(); return; }
    const missing = editable.find(f=>!values[f]?.trim());
    if (missing) {
      setError(t('请补全所有适用的变形。','すべての欄を入力してください。','Complete all available forms.'));
      refs.current.get(missing)?.focus();
      return;
    }
    setBusy(true); onBusy?.(true); setError('');
    try {
      const checked = await submit({selected,values});
      if (!active.current) return;
      setResult(checked);
      if (checked.correct && auto) timer.current=setTimeout(next,850);
    } catch(e) { setError((e as Error).message); }
    finally { setBusy(false); onBusy?.(false); }
  }
  return <section className="study-card verb-card" data-outcome={result ? result.correct?'pass':'retry':undefined}>
    <div className="verb-head">
      <div><small lang="ja">{q.context}</small><h2 lang="ja">{q.prompt}</h2><span>{localize(q.meaning)}</span></div>
      <label>{t('这是什么形？','何形ですか？','Which form is this?')}
        <select ref={selectRef} value={selected} disabled={busy||locked||result?.correct} onChange={e=>{
          const form=e.target.value as Form;
          changingForm.current=form!==selected;
          select(form); setResult(undefined);
        }}>
          <option value="" disabled>{t('请选择','選んでください','Choose a form')}</option>
          {forms.filter(f=>!q.omitted.includes(f)).map(f=><option key={f} value={f}>{label(f)}</option>)}
        </select>
      </label>
    </div>
    {selected && <>
      <p className="tiny-note">{t('只填动词，汉字或假名均可。','動詞だけを漢字か仮名で入力。','Enter just the verb in kanji or kana.')}</p>
      <div className="verb-grid">{forms.map(f=><label key={f} data-mark={q.omitted.includes(f)?'off':result?.errors.includes(f)?'wrong':f===selected?'given':result?'right':undefined}>
        <span>{label(f)}</span>
        {q.omitted.includes(f) ? <small>{t('此义下少用，免填','この意味では対象外','Not applicable in this sense')}</small> :
          <input ref={el=>{if(el) refs.current.set(f,el);else refs.current.delete(f);}} lang="ja" autoComplete="off" spellCheck={false} maxLength={100}
            aria-label={label(f)} readOnly={f===selected||busy||locked||result?.correct}
            value={f===selected?q.prompt:values[f]??''} tabIndex={f===selected?-1:0}
            onChange={e=>{change({...values,[f]:e.target.value});setError('');setResult(undefined);}}
            onKeyDown={e=>{
              if(e.key!=='Enter'||e.nativeEvent.isComposing||e.keyCode===229||e.repeat) return;
              e.preventDefault();
              const following=editable[editable.indexOf(f)+1];
              if (result?.correct || !following) void grade(preferences.autoAdvanceOnEnter);
              else refs.current.get(following)?.focus();
            }}/>}
        {result && !q.omitted.includes(f) && <small lang="ja">{result.errors.includes(f)?'✗':'✓'} {result.expected[f]}</small>}
      </label>)}</div>
      {result && <div role="status" className="verb-rule">
        <strong>{result.correct?t('全部正确','全問正解','All correct'):t('请订正','直しましょう','Try again')} · {q.prompt} → {label(result.given)} · {result.group}</strong>
        <p>{result.group==='Ⅰ'?'う段 → あ段＋ない（買う → 買わない、ある → ない） · う／つ／る → って · む／ぶ／ぬ → んで · く → いて（行く → 行って） · ぐ → いで · す → して · て／で → た／だ · 可能 え段＋る · 意向 お段＋う · 命令 え段 · 条件 え段＋ば':
          result.group==='Ⅱ'?'る → ない／て／た／られる／よう／ろ／れば（くれる → くれ）':'する → しない／して／した／できる／しよう／しろ／すれば · 来る → こない／きて／きた／こられる／こよう／こい／くれば'} · 禁止 辞書形＋な</p>
      </div>}
      {error && <p role="alert">{localize(error)}</p>}
      <div className="row-actions">
        <Button disabled={busy||locked} onClick={()=>void grade()}>{result?.correct?<ArrowRight/>:<Check/>}{result?.correct?t('下一题','次の問題','Next'):t('提交答案','回答する','Check answers')}</Button>
        <label className="toggle-row"><input type="checkbox" checked={preferences.autoAdvanceOnEnter} onChange={e=>setPreferences({autoAdvanceOnEnter:e.target.checked})}/>{t('回车答对自动下一题','Enterで正解したら次の問題へ','Advance on correct Enter')}</label>
      </div>
    </>}
  </section>;
}

export function VerbPractice() {
  const t=useTranslation();
  const [state,setState]=useState<VerbState>();
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const pending=useRef(false);
  const [grading,setGrading]=useState(false);
  async function draw(previous?:string) {
    if (pending.current) return;
    pending.current=true; setLoading(true); setError('');
    try {
      const next=await post<VerbState>('/verb-practice/draw',{previous});
      setState(next);
      if (previous) window.scrollTo(0,0);
      void post('/verb-practice/prefetch',{}).catch(()=>{ /* Draw retries when the queue empties. */ });
    } catch(e){setError((e as Error).message);}
    finally {pending.current=false;setLoading(false);}
  }
  useEffect(()=>{void draw();},[]);
  return <>
    <Heading eyebrow={t('专项练习','集中練習')} title={t('动词变形','動詞の活用','Verb conjugation')} description={t('第 1～35 课 · 先识别题面，再补全其余变形。','第1〜35課・形を選び、残りの活用を入力します。','Lessons 1–35. Identify the form, then complete the rest.')}/>
    <SpecialRank topic="verbs"/>
    <div className="study-navigation"><span role="status">{loading?t('正在出题……','出題中…','Preparing…'):state?.question.local?t('AI 暂不可用，已切换到本地抽题','AI が使えないためローカル出題','AI unavailable. Using local questions.'):t('AI 选题','AI 出題','AI selection')}</span>
      <Button secondary disabled={loading||grading} onClick={()=>void draw(state?.question.id)}>{t('下一题','次の問題','Next')}<ArrowRight/></Button></div>
    {error && <p role="alert">{localize(error)}</p>}
    {state && <VerbCard key={state.question.id} state={state} locked={loading} onBusy={setGrading} next={()=>void draw(state.question.id)} submit={async answer=>{
      const result=await post<VerbResult>('/verb-practice/answer',{id:state.question.id,answer});
      if(result.correct) window.dispatchEvent(new Event('practice-assessed'));
      return result;
    }}/>}
  </>;
}

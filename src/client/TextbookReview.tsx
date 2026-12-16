import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, Volume2 } from 'lucide-react';
import { reviewCards } from '../content/review-uses';
import { reviewNotes } from '../content/review-notes';
import type { Lesson } from '../shared/types';
import { translate } from './i18n';
import { localizePattern } from './pattern-localization';
import { usePreferences, useTranslation } from './preferences';
import type { Speech } from './speech';
import { Heading } from './ui';
import { AudioControls } from './AudioControls';

const storageKey = 'textbook-position-v1';
function bookmark(current:number) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (Array.isArray(saved?.open) && saved.open.every(Number.isInteger) && Number.isFinite(saved.y))
      return {open:saved.open as number[],y:Number(saved.y),translations:saved.translations !== false};
  } catch { /* Reading still works when browser storage is disabled. */ }
  return {open:[current],y:undefined,translations:true};
}
function normalize(value:string) { return value.normalize('NFKC').toLowerCase().replace(/\s/g,''); }
function jump(id:number) { document.getElementById('unit-'+id)?.scrollIntoView(); }

export function TextbookReview({lessons,current,speech,furigana}:{
  lessons:Lesson[];current:number;speech:Speech;furigana:boolean;
}) {
  const t = useTranslation();
  const {locale} = usePreferences();
  const [saved] = useState(()=>bookmark(current));
  const [expanded,setExpanded] = useState(saved.open);
  const [translations,showTranslations] = useState(saved.translations);
  const [player,setPlayer] = useState('');
  const [query,search] = useState('');
  const [closed,setClosed] = useState<number[]>([]);
  const keyword = normalize(query);
  const beforeSearch = useRef(0);
  const units = useMemo(()=>lessons.map(lesson=>{
    const title = translate(lesson.title);
    const cards = reviewCards(lesson).map(({card,topics,uses})=>{
      const notes = reviewNotes[card.id];
      const heading = notes && locale!=='zh-CN' ? uses.map(u=>u.label).join(' / ') : translate(card.title);
      const note = notes && locale!=='zh-CN' ? notes[locale==='en-US'?1:0] : translate(card.explanation);
      const patterns = card.pattern.map(pattern=>localizePattern(pattern));
      const rows = uses.map(({example,label,en})=>({example,label,meaning:locale==='en-US'
        ? en || notes?.[2+card.examples.indexOf(example)] || translate(example.zh) : example.zh}));
      const index = normalize([heading,note,...topics,...patterns,card.title,card.explanation,
        ...rows.flatMap(r=>[r.label,r.example.jp,r.example.kana,r.example.zh,r.meaning])].join(' '));
      return {id:card.id,heading,note,patterns,rows,index};
    });
    return {id:lesson.id,title,cards};
  }),[locale,lessons]);
  const matches = units.map(unit=>!keyword||normalize(unit.title).includes(keyword)?unit:
    {...unit,cards:unit.cards.filter(card=>card.index.includes(keyword))}).filter(unit=>unit.cards.length);
  const isOpen = (id:number)=>keyword?!closed.includes(id):expanded.includes(id);
  const all = matches.every(unit=>isOpen(unit.id));
  function toggle(ids:number[]) {
    if (keyword) setClosed(matches.map(unit=>unit.id).filter(id=>!ids.includes(id)));
    else setExpanded(ids);
  }
  useLayoutEffect(()=>{
    const frame = requestAnimationFrame(()=>{
      if (saved.y!==undefined) window.scrollTo(0,saved.y);
      else if (current>1) jump(current);
    });
    return ()=>cancelAnimationFrame(frame);
  },[saved]);
  useLayoutEffect(()=>{
    if (keyword) return;
    const save = ()=>{
      if (location.hash!=='#review/textbook') return;
      try { localStorage.setItem(storageKey,JSON.stringify({open:expanded,translations,y:window.scrollY})); }
      catch { /* Storage is optional. */ }
    };
    let frame=requestAnimationFrame(save);
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(save);};
    window.addEventListener('scroll',schedule);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule);};
  },[expanded,translations,keyword]);

  const selectLabel = t('跳到课次','課を選ぶ','Jump to');
  const hint = t('搜索句型、用法或例句','文型・使い方・例文を検索','Search patterns, notes or examples');
  return <div className="textbook">
    <Heading eyebrow={t('复习 · 初级 Ⅰ / Ⅱ','復習 · 初級 Ⅰ / Ⅱ','Review · Elementary I / II')} title={t('教材复习','教科書の復習','Textbook review')}/>
    <p className="source-note"><a href="https://www.3anet.co.jp/np/resrcs/240000/" target="_blank" rel="noreferrer">{t('第二版学习项目表','第2版の学習項目','2nd edition syllabus')}</a>
      {' · '}{t('依据公开教案和课程资料整理。第 32 课已核对照片中的六项，其余细注待对照原书逐页核对。','公開教案と教材に基づく整理です。第32課の写真の6項目を確認済み。細注は原本との照合が必要です。','Based on public lesson plans and course materials. Six topics checked against the lesson 32 photo. Other notes await page-by-page verification.')}</p>
    <div className="review-tools">
      <label className="search-box"><Search size={18}/><input type="search" placeholder={hint} aria-label={hint} value={query}
        onChange={e=>{
          if (!keyword) beforeSearch.current=window.scrollY;
          const value=e.target.value;
          search(value);setClosed([]);
          requestAnimationFrame(()=>window.scrollTo(0,normalize(value)?0:beforeSearch.current));
        }}/></label>
      <select aria-label={selectLabel} value="" onChange={e=>{
        const id=Number(e.target.value);
        search('');setExpanded([...new Set([...expanded,id])]);requestAnimationFrame(()=>jump(id));
      }}><option value="" disabled>{selectLabel}</option>{units.map(unit=><option key={unit.id} value={unit.id}>{unit.id} · {unit.title}</option>)}</select>
      <button disabled={!matches.length} onClick={()=>toggle(all?[]:matches.map(u=>u.id))}>
        {all?t('全部收起','すべて閉じる','Collapse all'):t('全部展开','すべて開く','Expand all')}</button>
      <label className="toggle-row"><input type="checkbox" checked={translations} onChange={e=>showTranslations(e.target.checked)}/>{t('显示译文','中国語訳','Translations')}</label>
    </div>
    {!matches.length && <p role="status">{t('没有匹配的语法','該当する文法はありません','No matching grammar')}</p>}
    {matches.map(({id,title,cards})=><section className="review-unit" key={id} id={'unit-'+id}>
      <h2><button aria-expanded={isOpen(id)} onClick={()=>toggle(matches.filter(u=>u.id===id?!isOpen(id):isOpen(u.id)).map(u=>u.id))}>
        <span>{String(id).padStart(2,'0')}</span>{title}<small>{cards.length} {t('项','項目','topics')}</small><ChevronDown size={18}/></button></h2>
      {isOpen(id)&&cards.map(card=><article key={card.id}>
        <h3>{card.heading}</h3>
        <div className="review-pattern">{card.patterns.join('　/　')}</div>
        <p className="review-note"><strong>{t('用法与注意','使い方と注意','Usage notes')}</strong>　{card.note}</p>
        {card.rows.map(({label,example,meaning},i)=>{
          const source='review-'+card.id+'-'+i;
          const play=()=>speech.say(example,'ja-JP',1,source);
          return <div key={source} className="review-row">
            <b lang="ja">{label}</b>
            <div>
              <div className="review-example">
                <div lang="ja">{furigana&&<p className="reading">{example.kana}</p>}<p className="japanese">{example.jp}</p></div>
                <button aria-expanded={player===source} aria-label={player===source?t('收起播放器','閉じる','Close player'):t('播放例句','例文を聞く','Play example')}
                  onClick={()=>{if(player===source) setPlayer(''); else {setPlayer(source);void play();}}}><Volume2 size={18}/></button>
              </div>
              {translations&&<p className="meaning">{meaning}</p>}
              {player===source&&<AudioControls speech={speech} sourceId={source} onPlay={play}/>}
            </div>
          </div>;
        })}
      </article>)}
    </section>)}
  </div>;
}

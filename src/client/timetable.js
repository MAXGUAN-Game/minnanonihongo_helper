import markup from './timetable.html?raw';
import styles from './timetable.css?raw';

// The recurring timetable owns its gestures and undo stack. The parent owns storage.
export function mountTimetable(parent, { initial, save, CATEGORIES, DAY_NAMES }) {
  const host = document.createElement('div');
  parent.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + styles + '</style>' + markup;
  const $ = id => root.getElementById(id);
  const controller = new AbortController();
  const listen = (type, handler, options) => {
    window.addEventListener(type, handler, { ...options, signal: controller.signal });
  };
  const state = structuredClone(initial);
  const persist = () => save(structuredClone(state));
  const uid = () => globalThis.crypto?.randomUUID?.() || 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2);
  const pad = (n) => String(n).padStart(2,'0');
  const timeText = (min) => `${pad(Math.floor(min/60))}:${pad(min%60)}`;
  const inputTime = (min) => min===1440?'00:00':timeText(min);
  const toMinutes = (s) => { if(!/^\d{2}:\d{2}$/.test(s)) return NaN; const [h,m]=s.split(':').map(Number); return h<24&&m<60?h*60+m:NaN; };
  const duration = (min) => min>=60 ? `${Math.floor(min/60)} 小时${min%60?' '+min%60+' 分钟':''}` : `${min} 分钟`;
  const MINUTE_HEIGHT=2, DRAG_DELAY=450, SNAP_MINUTES=1, FOLD_GAP=24;
  let editingId=null, history=[], toastTimer;
  let drag=null, dragFrame=0, suppressClickUntil=0, timelineInitialized=false, lastFolded=false;
  let copiedTasks=[], contextTarget=null, contextInvoker=null;
  let selectedIds=new Set(), boxGesture=null, blankGesture=null, selectionFrame=0;

  function remember() { history.push({events:structuredClone(events())}); if(history.length>20)history.shift(); }
  function commit(message) { const saved=persist(); render(); if(message)toast(message+(saved?'':'；请导出备份保存')); }
  function toast(message) { clearTimeout(toastTimer); $('toast').textContent=message; $('toast').hidden=false; toastTimer=setTimeout(()=>$('toast').hidden=true,4000); }
  function events() { return state.events; }
  function minutesFor(category,day) { return events().filter(e=>e.category===category&&(day===undefined||e.day===day)).reduce((sum,e)=>sum+e.end-e.start,0); }
  function element(tag,className,text) { const node=document.createElement(tag); if(className)node.className=className; if(text!==undefined)node.textContent=text; return node; }

  const FOLD_CANDIDATE_BANDS=[[0,470],[600,720],[840,1080],[1410,1440]];
  function activeFoldedBands() {
    if(!state.view.foldRoutines)return [];
    const focusEvents=events().filter(e=>e.category!=='routine');
    return FOLD_CANDIDATE_BANDS.filter(([start,end])=>!focusEvents.some(e=>e.start<end&&e.end>start));
  }
  function visibleTimelineRanges() {
    const bands=activeFoldedBands();
    if(!bands.length)return [[0,1440]];
    const ranges=[];let cursor=0;
    for(const [start,end] of bands){if(start>cursor)ranges.push([cursor,start]);cursor=Math.max(cursor,end);}
    if(cursor<1440)ranges.push([cursor,1440]);
    return ranges;
  }
  function foldSummaryText() {
    const bands=activeFoldedBands();
    if(!bands.length)return '当前所有折叠时段均含非工作安排，已全部自动展开。';
    const labels=[];
    const hasEarly=bands.some(([s,e])=>s===0&&e===470),hasLate=bands.some(([s,e])=>s===1410&&e===1440);
    for(const [s,e] of bands){
      if((s===0&&e===470)||(s===1410&&e===1440))continue;
      labels.push(`${timeText(s)}–${timeText(e)}`);
    }
    if(hasLate&&hasEarly)labels.push('23:30–次日 07:50');
    else if(hasEarly)labels.push('00:00–07:50');
    else if(hasLate)labels.push('23:30–24:00');
    const expanded=bands.length<FOLD_CANDIDATE_BANDS.length?'（含非工作安排的时段已自动展开）':'';
    return `整周折叠：${labels.join('、')}${expanded}。原有安排与统计保留；跨时段任务分段显示。`;
  }
  // One mapping drives rendering, pointer placement and drag offsets.
  function timelineSegments() {
    let top=0;
    return visibleTimelineRanges().map(([start,end],index)=>{
      const segment={start,end,top,index};top+=(end-start)*MINUTE_HEIGHT+FOLD_GAP;return segment;
    });
  }
  function timelineHeight() { const last=timelineSegments().at(-1);return last.top+(last.end-last.start)*MINUTE_HEIGHT; }
  function visibleMinute(minute) { return timelineSegments().some(segment=>minute>=segment.start&&minute<segment.end); }
  function minuteAtY(y) {
    for(const segment of timelineSegments())if(y>=segment.top&&y<segment.top+(segment.end-segment.start)*MINUTE_HEIGHT)return segment.start+(y-segment.top)/MINUTE_HEIGHT;
    return null;
  }
  function snappedMinuteAtY(y) {
    const minute=minuteAtY(y);if(minute===null)return null;
    const snapped=Math.max(0,Math.min(1440-SNAP_MINUTES,Math.round(minute/SNAP_MINUTES)*SNAP_MINUTES));
    return visibleMinute(snapped)?snapped:null;
  }
  function eventParts(event) {
    return timelineSegments().map(segment=>{
      const start=Math.max(event.start,segment.start),end=Math.min(event.end,segment.end);
      return {id:event.id+':'+segment.index,eventId:event.id,day:event.day,index:segment.index,start,end,top:segment.top+(start-segment.start)*MINUTE_HEIGHT};
    }).filter(part=>part.end>part.start);
  }
  function addFoldGaps(container,axis=false) {
    const segments=timelineSegments();
    for(let index=0;index<segments.length-1;index++) {
      const current=segments[index],next=segments[index+1],gap=element('div','fold-gap'+(axis?' axis-fold':''),axis?'···':`${timeText(current.end)}–${timeText(next.start)} 已折叠`);
      gap.style.top=(current.top+(current.end-current.start)*MINUTE_HEIGHT)+'px';gap.dataset.start=String(current.end);gap.dataset.end=String(next.start);gap.setAttribute('aria-hidden','true');container.append(gap);
    }
  }

  function selectedTasks() { return events().filter(item=>selectedIds.has(item.id)&&isVisible(item)); }
  function updateSelection() {
    selectedIds=new Set(selectedTasks().map(item=>item.id));
    root.querySelectorAll('.event').forEach(card=>{const selected=selectedIds.has(card.dataset.eventId);card.classList.toggle('is-selected',selected);card.setAttribute('aria-pressed',String(selected));});
    if(!boxGesture){
      // Keep toolbar geometry steady until an in-flight pointer gesture ends.
      if(!drag)$('selection-bar').hidden=!selectedIds.size;
      $('selection-count').textContent=selectedIds.size?`已选择 ${selectedIds.size} 项`:'已取消选择';
      $('selection-copy').disabled=!selectedIds.size;$('selection-delete').disabled=!selectedIds.size;
    }
  }
  function clearSelection() { cancelMarquee();selectedIds.clear();updateSelection(); }
  function copyTasks(items) {
    if(!items.length)return;
    copiedTasks=structuredClone(items).sort((a,b)=>a.day-b.day||a.start-b.start||a.id.localeCompare(b.id));
    toast(items.length===1?`已复制「${items[0].title}」，在目标时刻右键粘贴`:`已复制 ${items.length} 项，在目标时刻右键粘贴`);
  }
  // Day and clock offsets are independent: never roll a task over midnight.
  function shiftedTasks(items,anchor,day,start) {
    return items.map(item=>({...item,day:item.day+day-anchor.day,start:item.start+start-anchor.start,end:item.end+start-anchor.start}));
  }
  function shiftUnavailable(items,originals=[]) {
    if(items.some(item=>item.day<0||item.day>6))return '整体移动会超出周一至周日，请选择其他日期。';
    if(items.some(item=>item.start<0||item.end>1440))return '整体安排会超出 00:00–24:00，请选择其他时刻。';
    if(items.some(item=>!visibleMinute(item.start)&&!originals.some(original=>original.id===item.id&&original.day===item.day&&original.start===item.start)))return '任务开始时间落在折叠时段，请选择可见时刻或关闭折叠。';
    return '';
  }
  function marqueePoint(x,y) {
    const scroller=$('board-scroll'),rect=scroller.getBoundingClientRect();
    return {x:x-rect.left+scroller.scrollLeft,y:y-rect.top+scroller.scrollTop};
  }
  function updateMarquee() {
    const current=boxGesture;if(!current?.moved)return;
    const scroller=$('board-scroll'),bounds=scroller.getBoundingClientRect(),point=marqueePoint(current.x,current.y);
    const left=Math.min(current.origin.x,point.x),right=Math.max(current.origin.x,point.x),top=Math.min(current.origin.y,point.y),bottom=Math.max(current.origin.y,point.y);
    const viewportLeft=bounds.left-scroller.scrollLeft,viewportTop=bounds.top-scroller.scrollTop;
    const x=Math.max(bounds.left,left+viewportLeft),y=Math.max(bounds.top+root.querySelector('.day-head').offsetHeight,top+viewportTop),r=Math.min(bounds.right,right+viewportLeft),b=Math.min(bounds.bottom,bottom+viewportTop);
    current.box.style.cssText=`left:${x}px;top:${y}px;width:${Math.max(0,r-x)}px;height:${Math.max(0,b-y)}px`;
    const found=new Set(current.base);
    root.querySelectorAll('.day-list .event').forEach(card=>{
      const rect=card.getBoundingClientRect(),cx=rect.left-viewportLeft,cy=rect.top-viewportTop;
      if(cx<right&&cx+rect.width>left&&cy<bottom&&cy+rect.height>top)found.add(card.dataset.eventId);
    });
    selectedIds=found;updateSelection();
  }
  function autoScrollSelection() {
    if(!boxGesture)return;
    if(boxGesture.moved){
      const scroller=$('board-scroll'),rect=scroller.getBoundingClientRect();
      const speed=(p,min,max)=>p<min+24?-10:p>max-24?10:0;
      scroller.scrollLeft+=speed(boxGesture.x,Math.max(rect.left+58,0),Math.min(rect.right,innerWidth));
      scroller.scrollTop+=speed(boxGesture.y,Math.max(rect.top+root.querySelector('.day-head').offsetHeight,0),Math.min(rect.bottom,innerHeight));
      updateMarquee();
    }
    selectionFrame=requestAnimationFrame(autoScrollSelection);
  }
  function cancelMarquee(restore=true) {
    const current=boxGesture;if(!current)return;
    boxGesture=null;cancelAnimationFrame(selectionFrame);current.box.remove();host.classList.remove('selecting');
    if(restore)selectedIds=current.before;
    try{$('board-scroll').releasePointerCapture(current.pointerId);}catch(error){}
    suppressClickUntil=Date.now()+650;updateSelection();
  }
  $('board').addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary||$('event-dialog').open)return;
    // Suppress the release click of a gesture, never a fresh deliberate press.
    if(!drag&&!boxGesture)suppressClickUntil=0;
    const list=event.target.closest('.day-list');if(!list)return;
    const card=event.target.closest('.event');
    if(event.pointerType==='mouse'&&event.shiftKey){
      event.preventDefault();event.stopPropagation();finishDrag(false);closeContextMenu();blankGesture=null;
      const box=element('div','selection-box');root.append(box);
      boxGesture={pointerId:event.pointerId,origin:marqueePoint(event.clientX,event.clientY),originX:event.clientX,originY:event.clientY,x:event.clientX,y:event.clientY,before:new Set(selectedIds),base:event.ctrlKey||event.metaKey?new Set(selectedIds):new Set(),box,moved:false};
      host.classList.add('selecting');$('board-scroll').setPointerCapture(event.pointerId);selectionFrame=requestAnimationFrame(autoScrollSelection);return;
    }
    if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey){
      event.stopPropagation();
      if(card&&event.pointerType==='mouse'&&(event.ctrlKey||event.metaKey)&&!event.altKey){
        event.preventDefault();const id=card.dataset.eventId;if(selectedIds.has(id))selectedIds.delete(id);else selectedIds.add(id);updateSelection();
      }
      suppressClickUntil=Date.now()+650;return;
    }
    if(!card){const start=snappedMinuteAtY(event.clientY-list.getBoundingClientRect().top);if(start!==null)blankGesture={pointerId:event.pointerId,x:event.clientX,y:event.clientY,day:Number(list.dataset.day),start};}
  },true);
  listen('pointermove',event=>{
    if(blankGesture?.pointerId===event.pointerId&&Math.hypot(event.clientX-blankGesture.x,event.clientY-blankGesture.y)>8)blankGesture=null;
    if(boxGesture?.pointerId!==event.pointerId)return;
    boxGesture.x=event.clientX;boxGesture.y=event.clientY;
    boxGesture.moved ||= Math.hypot(event.clientX-boxGesture.originX,event.clientY-boxGesture.originY)>8;
    event.preventDefault();updateMarquee();
  },{passive:false});
  listen('pointerup',event=>{
    if(boxGesture?.pointerId===event.pointerId){event.preventDefault();cancelMarquee(false);return;}
    const current=blankGesture;blankGesture=null;
    if(current?.pointerId===event.pointerId&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&Date.now()>=suppressClickUntil){
      clearSelection();openEditor(current.day,null,current.start);
    }
  });
  listen('pointercancel',()=>{blankGesture=null;cancelMarquee();});
  listen('lostpointercapture',event=>{if(boxGesture?.pointerId===event.pointerId)cancelMarquee();});
  root.addEventListener('scroll',()=>{blankGesture=null;if(boxGesture)updateMarquee();},{capture:true,passive:true});
  $('selection-copy').addEventListener('click',()=>copyTasks(selectedTasks()));
  $('selection-clear').addEventListener('click',clearSelection);
  $('selection-delete').addEventListener('click',()=>{
    const items=selectedTasks();if(!items.length)return;
    remember();const ids=new Set(items.map(item=>item.id));state.events=events().filter(item=>!ids.has(item.id));clearSelection();commit(`已删除 ${items.length} 项，可撤销`);
  });

  function closeContextMenu(restoreFocus=false) {
    const invoker=contextInvoker;
    $('context-menu').hidden=true;contextTarget=null;contextInvoker=null;
    if(restoreFocus&&invoker?.isConnected)invoker.focus({preventScroll:true});
  }
  function pasteUnavailable(target=contextTarget) {
    if(!copiedTasks.length)return '先在任务卡上右键，选择「复制任务」。';
    if(!target)return '请重新选择要粘贴的日期和时间。';
    if(!visibleMinute(target.start))return '该时刻已折叠，请选择可见时刻或关闭折叠开关。';
    if(events().length+copiedTasks.length>2000)return '这一周安排过多，请先删除不再需要的事项。';
    return shiftUnavailable(shiftedTasks(copiedTasks,copiedTasks[0],target.day,target.start));
  }
  function openContextMenu(event,list) {
    event.preventDefault();event.stopPropagation();
    // A touch long press belongs to dragging, not the desktop context menu.
    if(event.pointerType==='touch'||drag?.pointerType==='touch'||drag?.phase==='dragging'||drag?.phase==='panning')return;
    if(drag)finishDrag(false);
    const card=event.target.closest('.event'),item=card?events().find(e=>e.id===card.dataset.eventId):null;
    const rect=list.getBoundingClientRect(),keyboard=event.clientX===0&&event.clientY===0;
    let start=keyboard&&item?Number(card.dataset.start):snappedMinuteAtY(event.clientY-rect.top);
    if(start===null){
      if(!item){closeContextMenu();toast('此时段已折叠，请选择可见时刻。');return;}
      // Copy stays available on a card even if rounding its edge lands in a fold.
      const minute=minuteAtY(event.clientY-rect.top);
      start=minute===null?Number(card.dataset.start):Math.round(minute/SNAP_MINUTES)*SNAP_MINUTES;
    }
    closeContextMenu();contextTarget={day:Number(list.dataset.day),start,itemId:item?.id||null};
    contextInvoker=card||$('board-scroll');

    $('context-time').textContent=`${DAY_NAMES[contextTarget.day]} · ${timeText(start)}`;
    $('context-copy').hidden=!item;
    const unavailable=pasteUnavailable();$('context-paste').disabled=Boolean(unavailable);
    $('context-copy').textContent=item&&selectedIds.has(item.id)&&selectedIds.size>1?`复制选中的 ${selectedIds.size} 项`:'复制任务';
    $('context-hint').textContent=unavailable||(copiedTasks.length===1?`已复制：${copiedTasks[0].title} · ${duration(copiedTasks[0].end-copiedTasks[0].start)}`:`已复制 ${copiedTasks.length} 项，以最早任务对齐此时刻`);
    const menu=$('context-menu');menu.hidden=false;
    const anchor=card?.getBoundingClientRect(),x=keyboard&&anchor?anchor.left+12:event.clientX,y=keyboard&&anchor?Math.max(8,anchor.top+12):event.clientY;
    menu.style.left=Math.max(8,Math.min(window.innerWidth-menu.offsetWidth-8,x))+'px';
    menu.style.top=Math.max(8,Math.min(window.innerHeight-menu.offsetHeight-8,y))+'px';
    (menu.querySelector('button:not([hidden]):not(:disabled)')||menu).focus({preventScroll:true});
  }
  function copyContextTask() {
    if(!contextTarget)return;
    const item=events().find(e=>e.id===contextTarget.itemId);if(!item)return;
    copyTasks(selectedIds.has(item.id)?selectedTasks():[item]);closeContextMenu(true);
  }
  function pasteContextTask() {
    const unavailable=pasteUnavailable();if(unavailable){toast(unavailable);return;}
    const target={...contextTarget},copies=shiftedTasks(copiedTasks,copiedTasks[0],target.day,target.start).map(item=>({...item,id:uid()}));
    remember();events().push(...copies);closeContextMenu();clearSelection();
    // Pasting and dragging respect the current routine visibility preference.
    const suffix=copies.every(isVisible)?'':'（部分任务在当前筛选下隐藏）';
    commit(`已粘贴 ${copies.length} 项到${DAY_NAMES[target.day]} ${timeText(target.start)}${suffix}，可撤销`);
  }
  $('context-copy').addEventListener('click',copyContextTask);
  $('context-paste').addEventListener('click',pasteContextTask);
  $('context-menu').addEventListener('contextmenu',event=>{event.preventDefault();event.stopPropagation();});
  $('context-menu').addEventListener('keydown',event=>{
    if(event.key==='Escape'||event.key==='Tab'){
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();}
      closeContextMenu(true);return;
    }
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    event.preventDefault();
    const options=Array.from($('context-menu').querySelectorAll('button:not([hidden]):not(:disabled)'));
    if(!options.length)return;
    const index=options.indexOf(root.activeElement),next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
    options[next].focus({preventScroll:true});
  });
  root.addEventListener('pointerdown',event=>{if(!$('context-menu').hidden&&!$('context-menu').contains(event.target))closeContextMenu();},true);
  root.addEventListener('scroll',()=>closeContextMenu(),{capture:true,passive:true});
  listen('scroll',()=>{blankGesture=null;closeContextMenu();});
  listen('resize',()=>closeContextMenu());

  function isVisible(event) {
    return (event.category==='routine'?state.view.showRoutines:state.view.filter==='all'||event.category===state.view.filter)&&eventParts(event).length>0;
  }
  // Connected overlap groups share a column count; touching endpoints do not overlap.
  function layoutEvents(items) {
    const result=new Map();let group=[],groupEnd=-1;
    function finishGroup() {
      const ends=[],placements=[];
      for(const event of group) {
        let lane=ends.findIndex(end=>end<=event.start);
        if(lane<0)lane=ends.length;
        ends[lane]=event.end;placements.push({event,lane});
      }
      for(const {event,lane} of placements)result.set(event.id,{lane,columns:ends.length});
    }
    for(const event of [...items].sort((a,b)=>a.start-b.start||b.end-a.end||a.id.localeCompare(b.id))) {
      if(group.length&&event.start>=groupEnd){finishGroup();group=[];groupEnd=-1;}
      group.push(event);groupEnd=Math.max(groupEnd,event.end);
    }
    if(group.length)finishGroup();return result;
  }
  function positionCard(card,part,placement) {
    const {lane,columns}=placement;
    card.style.top=part.top+'px';
    card.style.height=Math.max(2,(part.end-part.start)*MINUTE_HEIGHT-2)+'px';
    card.style.left=`calc(${lane/columns*100}% + ${6-lane/columns*12}px)`;
    card.style.width=`calc(${100/columns}% - ${12/columns+3}px)`;
    card.dataset.lane=String(lane);card.dataset.columns=String(columns);
    card.dataset.start=String(part.start);card.dataset.end=String(part.end);card.dataset.segmentIndex=String(part.index);
  }
  function applyTimelineLayout(previews=[]) {
    const replacements=new Map(previews.map(item=>[item.id,item]));
    const projected=events().filter(isVisible).map(event=>replacements.get(event.id)||event);
    const parts=projected.flatMap(eventParts);
    const placements=new Map();
    for(let day=0;day<7;day++)for(const [id,value] of layoutEvents(parts.filter(e=>e.day===day)))placements.set(id,value);
    const byId=new Map(parts.map(part=>[part.id,part]));
    root.querySelectorAll('.day-list .event').forEach(card=>{
      if(replacements.has(card.dataset.eventId))return;
      const part=byId.get(card.dataset.eventId+':'+card.dataset.segmentIndex);if(part)positionCard(card,part,placements.get(part.id));
    });
    if(previews.length&&drag?.previews)for(const node of drag.previews){const part=byId.get(node.dataset.eventId+':'+node.dataset.segmentIndex);if(part)positionCard(node,part,placements.get(part.id));}
  }

  function renderStats() {
    const container=$('stats');container.replaceChildren();
    const categories=Object.keys(CATEGORIES).filter(key=>key!=='routine'&&(!CATEGORIES[key].retired||minutesFor(key)>0));
    const total=categories.reduce((sum,key)=>sum+minutesFor(key),0);
    const heading=element('div','summary-heading');
    heading.append(element('h2','','每周时间分配'),element('strong','',duration(total)));
    const track=element('div','summary-track');track.setAttribute('role','img');
    track.setAttribute('aria-label',categories.map(key=>CATEGORIES[key].name+' '+duration(minutesFor(key))).join('，'));
    const legend=element('div','summary-legend');
    for(const key of categories){
      const config=CATEGORIES[key],minutes=minutesFor(key);
      if(minutes){const segment=element('span','summary-segment');segment.style.width=(minutes/total*100)+'%';segment.style.background=config.color;segment.title=config.name+' · '+duration(minutes);segment.dataset.category=key;track.append(segment);}
      const item=element('article','summary-item');item.dataset.cat=key;
      const dot=element('span','summary-dot');dot.style.background=config.color;dot.setAttribute('aria-hidden','true');
      item.append(dot,element('span','',config.name),element('strong','',duration(minutes)));legend.append(item);
    }
    container.append(heading,track,legend);
  }
  function render() {
    closeContextMenu();
    cancelMarquee();blankGesture=null;
    if(drag)finishDrag(false);
    const scroller=$('board-scroll'),oldTop=scroller.scrollTop,oldLeft=scroller.scrollLeft;
    const folded=state.view.foldRoutines===true,segments=timelineSegments(),height=timelineHeight(),foldChanged=lastFolded!==folded;
    $('show-routines').checked=state.view.showRoutines;
    $('fold-routines').checked=folded;$('fold-summary').hidden=!folded;if(folded)$('fold-summary').textContent=foldSummaryText();
    root.querySelectorAll('[data-filter]').forEach(button=>{const active=button.dataset.filter===state.view.filter;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    $('undo-btn').disabled=!history.length;
    renderStats();
    const board=$('board'); board.replaceChildren();board.classList.toggle('folded',folded);
    const axis=element('div','time-axis'),axisHead=element('div','time-axis-head'),axisList=element('div','time-axis-list');
    axis.setAttribute('aria-hidden','true');axisHead.append(element('span','','时间'),element('small','',folded?'已折叠':'全天'));axisList.style.height=height+'px';
    segments.forEach((segment,index)=>{
      const ticks=new Set([segment.start]);
      for(let minute=Math.ceil(segment.start/60)*60;minute<segment.end;minute+=60)ticks.add(minute);
      if(index===segments.length-1)ticks.add(segment.end);
      for(const minute of [...ticks].sort((a,b)=>a-b)){
        const tick=element('span','time-tick',timeText(minute));tick.dataset.minute=String(minute);tick.style.top=(segment.top+(minute-segment.start)*MINUTE_HEIGHT)+'px';
        if(index===segments.length-1&&minute===segment.end)tick.style.transform='translateY(-100%)';
        axisList.append(tick);
      }
    });
    addFoldGaps(axisList,true);
    axis.append(axisHead,axisList);board.append(axis);
    for(let day=0;day<7;day++) {
      const all=events().filter(e=>e.day===day), total=all.filter(e=>e.category!=='routine').reduce((n,e)=>n+e.end-e.start,0);
      const column=element('section','day'+(day>=5?' weekend':'')); column.dataset.day=String(day);column.setAttribute('aria-label',DAY_NAMES[day]);
      const head=element('div','day-head'),heading=element('div','day-heading');
      heading.append(element('span','day-name',DAY_NAMES[day]));
      const meta=element('div','day-meta');
      meta.append(element('span','',total?duration(total):''));
      heading.append(meta);head.append(heading);
      const list=element('div','day-list');list.dataset.day=String(day);list.dataset.minuteHeight=String(MINUTE_HEIGHT);
      list.dataset.segments=JSON.stringify(segments);list.style.height=height+'px';
      if(folded)for(const segment of segments){
        const background=element('div','timeline-segment');background.style.top=segment.top+'px';background.style.height=((segment.end-segment.start)*MINUTE_HEIGHT)+'px';
        background.style.backgroundPosition=`0 ${-(segment.start*MINUTE_HEIGHT)%120}px,0 ${-(segment.start*MINUTE_HEIGHT)%30}px`;background.setAttribute('aria-hidden','true');list.append(background);
      }
      addFoldGaps(list);
      list.addEventListener('contextmenu',event=>openContextMenu(event,list));
      const visible=all.filter(isVisible).sort((a,b)=>a.start-b.start||a.end-b.end||a.title.localeCompare(b.title));
      visible.forEach(event=>eventParts(event).forEach(part=>{
        const config=CATEGORIES[event.category], card=element('button','event');card.type='button';card.dataset.eventId=event.id;card.dataset.category=event.category;
        card.dataset.segmentIndex=String(part.index);
        const partial=part.start!==event.start||part.end!==event.end;
        card.style.setProperty('--event-color',config.color);card.style.setProperty('--event-bg',config.bg);card.style.setProperty('--event-ink',config.ink);
        card.setAttribute('aria-label',`编辑 ${DAY_NAMES[day]} ${timeText(event.start)}至${timeText(event.end)} ${event.title}${partial?'，此处显示 '+timeText(part.start)+'至'+timeText(part.end):''}`);
        card.setAttribute('aria-describedby','drag-instructions');card.draggable=false;
        card.title=`${DAY_NAMES[day]} ${timeText(event.start)}–${timeText(event.end)} · ${event.title}${partial?'\n部分时段已折叠，完整时长 '+duration(event.end-event.start):''}${event.notes?'\n'+event.notes:''}\n点击编辑，长按拖动，右键复制`;
        card.classList.toggle('compact',part.end-part.start<45);card.classList.toggle('brief',part.end-part.start<30);card.classList.toggle('tiny',part.end-part.start<18);card.classList.toggle('has-notes',Boolean(event.notes));
        card.append(element('span','event-time',`${timeText(part.start)} – ${timeText(part.end)}`),element('span','event-title',event.title+(part.start>event.start?'（续）':'')));
        if(event.notes)card.append(element('span','event-note',event.notes));
        card.append(element('span','event-foot',`${config.short} · ${partial?'完整 ':''}${duration(event.end-event.start)}`));
        card.addEventListener('click',click=>{if(click.shiftKey||click.ctrlKey||click.metaKey||click.altKey||(click.detail&&Date.now()<suppressClickUntil)){click.preventDefault();return;}openEditor(day,event.id);});
        card.addEventListener('pointerdown',pressCard);
        card.addEventListener('dragstart',event=>event.preventDefault());list.append(card);
      }));
      const add=element('button','day-add','＋ 添加安排');add.type='button';add.setAttribute('aria-label',`为${DAY_NAMES[day]}添加安排`);add.addEventListener('click',()=>openEditor(day));head.append(add);
      column.append(head,list);board.append(column);
    }
    applyTimelineLayout();updateSelection();
    scroller.scrollTop=timelineInitialized&&!foldChanged?oldTop:folded?0:8*60*MINUTE_HEIGHT;scroller.scrollLeft=oldLeft;timelineInitialized=true;lastFolded=folded;
    const total=events().filter(event=>event.category!=='routine').reduce((n,event)=>n+event.end-event.start,0);
    $('week-total').textContent='每周重点投入 '+duration(total)+(folded?'（含折叠时段）':'');
  }

  function pressCard(event) {
    if(event.button!==0||!event.isPrimary||event.shiftKey||event.ctrlKey||event.metaKey||event.altKey||$('event-dialog').open)return;
    closeContextMenu();
    if(drag)finishDrag(false);
    const card=event.currentTarget,item=events().find(e=>e.id===card.dataset.eventId);
    if(!item)return;
    const listRect=card.parentElement.getBoundingClientRect(),grabMinute=minuteAtY(event.clientY-listRect.top);
    if(grabMinute===null)return;
    const items=selectedIds.has(item.id)?structuredClone(selectedTasks()):[{...item}],ids=new Set(items.map(task=>task.id));
    const sourceCards=Array.from(root.querySelectorAll('.event')).filter(node=>ids.has(node.dataset.eventId));
    const current={pointerId:event.pointerId,pointerType:event.pointerType,card,sourceCards,item:{...item},items,ids,phase:'pending',x:event.clientX,y:event.clientY,originX:event.clientX,originY:event.clientY,lastX:event.clientX,lastY:event.clientY,grabMinutes:grabMinute-item.start,previews:[],target:null,targets:[],moved:false,timer:0};
    drag=current;
    if(!selectedIds.has(item.id)){selectedIds.clear();updateSelection();}
    card.classList.add('press-pending');
    try{card.setPointerCapture(event.pointerId);}catch(error){}
    current.timer=setTimeout(()=>{
      if(drag!==current||current.phase!=='pending')return;
      current.phase='dragging';card.classList.remove('press-pending');sourceCards.forEach(node=>node.classList.add('is-dragging'));
      host.classList.add('dragging');
      $('drag-label').hidden=false;$('drag-announcement').textContent=`已拿起 ${items.length} 项，拖到目标时间后松手；按 Escape 取消。`;
      updateDragTarget();dragFrame=requestAnimationFrame(autoScrollDrag);
    },DRAG_DELAY);
  }
  function movePointer(event) {
    if(!drag||event.pointerId!==drag.pointerId)return;
    drag.x=event.clientX;drag.y=event.clientY;
    if(drag.phase==='pending'&&Math.hypot(drag.x-drag.originX,drag.y-drag.originY)>8) {
      clearTimeout(drag.timer);drag.card.classList.remove('press-pending');suppressClickUntil=Date.now()+650;
      if(drag.pointerType==='touch')drag.phase='panning';else{finishDrag(false);return;}
    }
    if(drag.phase==='panning') {
      const scroller=$('board-scroll'),deltaX=drag.lastX-drag.x,deltaY=drag.lastY-drag.y,oldTop=scroller.scrollTop;
      scroller.scrollLeft+=deltaX;scroller.scrollTop+=deltaY;
      const remaining=deltaY-(scroller.scrollTop-oldTop);if(Math.abs(remaining)>1)window.scrollBy(0,remaining);
      event.preventDefault();
    } else if(drag.phase==='dragging') {
      drag.moved ||= Math.hypot(drag.x-drag.originX,drag.y-drag.originY)>3;
      event.preventDefault();updateDragTarget();
    }
    if(drag){drag.lastX=drag.x;drag.lastY=drag.y;}
  }
  function updateDragTarget() {
    if(!drag||drag.phase!=='dragging')return;
    const scroller=$('board-scroll'),bounds=scroller.getBoundingClientRect(),axis=$('board').querySelector('.time-axis').getBoundingClientRect();
    let target=null,targets=[],unavailable='';
    if(drag.x>=Math.max(bounds.left,axis.right)&&drag.x<bounds.right&&drag.y>bounds.top&&drag.y<bounds.bottom) {
      for(const list of root.querySelectorAll('.day-list')) {
        const rect=list.getBoundingClientRect(),head=list.previousElementSibling.getBoundingClientRect();
        if(drag.x>=rect.left&&drag.x<rect.right&&drag.y>=Math.max(rect.top,head.bottom)&&drag.y<Math.min(rect.bottom,bounds.bottom)) {
          const day=Number(list.dataset.day),length=drag.item.end-drag.item.start;
          const pointerMinute=minuteAtY(drag.y-rect.top);if(pointerMinute===null)break;
          let start=Math.round((pointerMinute-drag.grabMinutes)/SNAP_MINUTES)*SNAP_MINUTES;
          if(drag.items.length===1)start=Math.max(0,Math.min(1440-length,start));
          if(!drag.moved&&day===drag.item.day)start=drag.item.start;
          else if(!visibleMinute(start))break;
          targets=shiftedTasks(drag.items,drag.item,day,start);unavailable=shiftUnavailable(targets,drag.items);
          if(unavailable){targets=[];break;}
          target=targets.find(item=>item.id===drag.item.id);
          const parts=targets.flatMap(item=>eventParts(item).map(part=>({...part,item})));
          while(drag.previews.length>parts.length)drag.previews.pop().remove();
          while(drag.previews.length<parts.length){const preview=element('div','drag-preview');preview.setAttribute('aria-hidden','true');drag.previews.push(preview);}
          drag.previews.forEach((node,index)=>{
            const part=parts[index],config=CATEGORIES[part.item.category];node.dataset.eventId=part.eventId;node.dataset.segmentIndex=String(part.index);node.hidden=false;node.textContent=part.item.title;
            node.style.setProperty('--event-color',config.color);node.style.setProperty('--event-bg',config.bg);node.style.setProperty('--event-ink',config.ink);
            root.querySelector(`.day-list[data-day="${part.day}"]`).append(node);
          });break;
        }
      }
    }
    drag.target=target;drag.targets=targets;
    const label=$('drag-label');label.classList.toggle('invalid',!target);
    if(target) {
      applyTimelineLayout(targets);
      const conflicts=events().filter(e=>isVisible(e)&&!drag.ids.has(e.id)&&targets.some(task=>e.day===task.day&&e.start<task.end&&e.end>task.start));
      label.textContent=`${targets.length>1?targets.length+' 项 · ':''}${DAY_NAMES[target.day]} ${timeText(target.start)}–${timeText(target.end)}${conflicts.length?' · 与 '+conflicts.length+' 项并行':''}`;
    } else {
      drag.previews.forEach(node=>node.hidden=true);applyTimelineLayout();
      label.textContent=unavailable||(state.view.foldRoutines?'移到未折叠的时刻，或松手取消':'移回日历时间区域，或松手取消');
    }
    label.style.left=Math.max(8,Math.min(window.innerWidth-label.offsetWidth-8,drag.x+14))+'px';
    label.style.top=Math.max(8,Math.min(window.innerHeight-label.offsetHeight-8,drag.y+20))+'px';
  }
  function autoScrollDrag() {
    if(!drag||drag.phase!=='dragging')return;
    if(!drag.moved){dragFrame=requestAnimationFrame(autoScrollDrag);return;}
    const scroller=$('board-scroll'),bounds=scroller.getBoundingClientRect(),axis=$('board').querySelector('.time-axis').getBoundingClientRect();
    const top=Math.max(8,bounds.top+root.querySelector('.day-head').offsetHeight),bottom=Math.min(bounds.bottom,window.innerHeight-8),left=Math.max(bounds.left,axis.right),right=Math.min(bounds.right,window.innerWidth-8);
    if(drag.x>=bounds.left&&drag.x<=bounds.right&&drag.y>=bounds.top&&drag.y<=bounds.bottom) {
      const speed=(point,min,max)=>point<min+36?-Math.min(14,(min+36-point)*.4):point>max-36?Math.min(14,(point-max+36)*.4):0;
      const dx=speed(drag.x,left,right),dy=speed(drag.y,top,bottom),beforeX=scroller.scrollLeft,beforeY=scroller.scrollTop;
      scroller.scrollLeft+=dx;scroller.scrollTop+=dy;
      if(scroller.scrollLeft!==beforeX||scroller.scrollTop!==beforeY){drag.moved=true;updateDragTarget();}
    }
    dragFrame=requestAnimationFrame(autoScrollDrag);
  }
  function finishDrag(save) {
    if(!drag)return;
    const current=drag,target=current.target,active=current.phase==='dragging';drag=null;
    clearTimeout(current.timer);cancelAnimationFrame(dragFrame);
    current.card.classList.remove('press-pending');current.sourceCards.forEach(node=>node.classList.remove('is-dragging'));current.previews.forEach(node=>node.remove());
    host.classList.remove('dragging');$('drag-label').hidden=true;
    if(active||current.phase==='panning')suppressClickUntil=Date.now()+650;
    try{if(current.card.hasPointerCapture(current.pointerId))current.card.releasePointerCapture(current.pointerId);}catch(error){}
    if(save&&active&&target&&(target.day!==current.item.day||target.start!==current.item.start)) {
      if(current.targets.every(task=>events().some(e=>e.id===task.id))) {
        remember();for(const task of current.targets){const item=events().find(e=>e.id===task.id);item.day=task.day;item.start=task.start;item.end=task.end;}
        const conflicts=events().filter(e=>!current.ids.has(e.id)&&current.targets.some(task=>e.day===task.day&&e.start<task.end&&e.end>task.start));
        if(conflicts.some(e=>e.category!=='routine'&&!isVisible(e)))state.view.filter='all';
        const message=`已移动 ${current.targets.length} 项到${DAY_NAMES[target.day]} ${timeText(target.start)}–${timeText(target.end)}${conflicts.some(isVisible)?'，重叠安排已并排显示':''}`;
        $('drag-announcement').textContent=message;commit(message);return;
      }
    }
    applyTimelineLayout();updateSelection();if(active)$('drag-announcement').textContent='位置保持不变。';
  }
  listen('pointermove',movePointer,{passive:false});
  listen('pointerup',event=>{
    if(!drag||event.pointerId!==drag.pointerId)return;
    if(drag.phase==='dragging'){drag.x=event.clientX;drag.y=event.clientY;updateDragTarget();event.preventDefault();}
    finishDrag(true);
  });
  listen('pointercancel',event=>{if(drag?.pointerId===event.pointerId)finishDrag(false);});
  listen('lostpointercapture',event=>{if(drag?.pointerId===event.pointerId)finishDrag(false);});
  function cancelGestures(){finishDrag(false);cancelMarquee();blankGesture=null;closeContextMenu();}
  listen('blur',cancelGestures);
  listen('keydown',event=>{
    if(event.key==='Escape'){
      if(drag||boxGesture){event.preventDefault();cancelGestures();}
      else if(selectedIds.size&&!$('event-dialog').open){event.preventDefault();clearSelection();}
    }
    const target=event.composedPath()[0];
    const editing=target instanceof Element&&(target.closest('textarea,[role="textbox"]')||target.isContentEditable||(target.matches('input')&&!['checkbox','radio','button','submit','reset','file','range','color','hidden','image'].includes(target.type)));
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&!event.shiftKey&&!event.altKey&&!editing&&!$('event-dialog').open){event.preventDefault();undo();}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelGestures();},{signal:controller.signal});
  $('board-scroll').addEventListener('scroll',()=>{if(drag?.phase==='dragging')updateDragTarget();},{passive:true});

  function openEditor(day,id=null,start=null) {
    closeContextMenu();
    editingId=id;
    const event=id?events().find(e=>e.id===id):{title:'',day,category:state.view.filter==='all'?'japanese':state.view.filter,start:start??19*60+30,end:start===null?20*60+30:Math.min(1440,start+30),notes:''};
    if(!event)return;
    $('event-form').reset();$('event-day').replaceChildren();$('copy-days').replaceChildren();
    $('event-category').querySelectorAll('[data-retired]').forEach(option=>option.remove());
    if(CATEGORIES[event.category].retired){
      const option=element('option','',CATEGORIES[event.category].name+'（保留原分类）');option.value=event.category;option.dataset.retired='true';$('event-category').append(option);
    }
    DAY_NAMES.forEach((name,i)=>{
      const option=element('option','',name);option.value=String(i);$('event-day').append(option);
      const label=element('label'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.name='copyDay';checkbox.value=String(i);label.append(checkbox,document.createTextNode(name));$('copy-days').append(label);
    });
    $('dialog-title').textContent=id?'编辑安排':'添加安排';
    $('event-title').value=event.title;$('event-day').value=String(event.day);$('event-category').value=event.category;$('event-start').value=inputTime(event.start);$('event-end').value=inputTime(event.end);$('event-notes').value=event.notes;
    $('delete-event').hidden=!id;$('copy-details').open=false;$('form-error').hidden=true;
    updateEditorHint();$('event-dialog').showModal();$('event-title').focus();
  }
  function readTimes() { const start=toMinutes($('event-start').value);let end=toMinutes($('event-end').value);if(end===0)end=1440;return {start,end}; }
  function updateEditorHint() {
    const {start,end}=readTimes(),day=Number($('event-day').value);
    $('duration-hint').textContent=(Number.isFinite(start)&&Number.isFinite(end)&&end>start?'时长 '+duration(end-start)+'。':'')+'结束 00:00 表示当天 24:00；跨夜安排请拆到两天。';
    root.querySelectorAll('input[name="copyDay"]').forEach(input=>{input.disabled=Number(input.value)===day;if(input.disabled)input.checked=false;});
    const targets=[day,...Array.from(root.querySelectorAll('input[name="copyDay"]:checked'),input=>Number(input.value))];
    const overlaps=events().filter(e=>e.id!==editingId&&targets.includes(e.day)&&start<e.end&&end>e.start);
    $('overlap-warning').hidden=!overlaps.length||end<=start;
    $('overlap-warning').textContent=overlaps.length?`与 ${overlaps.slice(0,3).map(e=>DAY_NAMES[e.day]+'「'+e.title+'」').join('、')}${overlaps.length>3?'等':''} 时间重叠。如有意同时进行，仍可保存。`:'';
  }
  function closeEditor() { $('event-dialog').close();editingId=null; }
  function saveEditor(event) {
    event.preventDefault();const title=$('event-title').value.trim(),{start,end}=readTimes(),day=Number($('event-day').value),category=$('event-category').value,notes=$('event-notes').value.trim();
    let error='';if(!title)error='请填写安排名称。';else if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)error='结束时间需要晚于开始时间；到午夜结束请填 00:00。';
    const copies=Array.from(root.querySelectorAll('input[name="copyDay"]:checked'),input=>Number(input.value));
    if(events().length+copies.length+(editingId?0:1)>2000)error='这一周安排过多，请先删除不再需要的事项。';
    if(error){$('form-error').textContent=error;$('form-error').hidden=false;return;}
    remember();const value={id:editingId||uid(),day,start,end,title,category,notes};
    if(editingId) { const index=events().findIndex(e=>e.id===editingId);events()[index]=value; }else events().push(value);
    copies.forEach(target=>events().push({...value,id:uid(),day:target}));
    if(category==='routine')state.view.showRoutines=true;
    else if(state.view.filter!=='all'&&state.view.filter!==category)state.view.filter=CATEGORIES[category].retired?'all':category;
    closeEditor();commit(copies.length?`已保存，并复制到另外 ${copies.length} 天`:'安排已保存');
  }

  function undo() {
    cancelGestures();clearSelection();
    if(!history.length)return;
    const previous=history.pop();state.events=previous.events;
    commit('已撤销上一次修改');
  }
  function initCategories() {
    const filters=$('category-filters'),all=element('button','filter','全部重点');all.type='button';all.dataset.filter='all';filters.append(all);
    for(const [key,config] of Object.entries(CATEGORIES)){
      if(config.retired)continue;
      const option=element('option','',config.name);option.value=key;$('event-category').append(option);
      if(key==='routine')continue;
      const button=element('button','filter'),dot=element('span','filter-dot');button.type='button';button.dataset.filter=key;dot.style.background=config.color;
      button.append(dot,document.createTextNode(config.short));filters.append(button);
    }
    filters.addEventListener('click',event=>{const button=event.target.closest('[data-filter]');if(!button)return;cancelGestures();clearSelection();state.view.filter=button.dataset.filter;persist();render();});
  }

  $('event-form').addEventListener('submit',saveEditor);
  for(const id of ['event-day','event-start','event-end'])$(id).addEventListener('input',updateEditorHint);
  $('copy-days').addEventListener('change',updateEditorHint);
  $('close-dialog').addEventListener('click',closeEditor);$('cancel-dialog').addEventListener('click',closeEditor);
  $('event-dialog').addEventListener('close',()=>{editingId=null;});
  $('delete-event').addEventListener('click',()=>{if(!editingId)return;remember();state.events=events().filter(e=>e.id!==editingId);closeEditor();commit('安排已删除，可点击「撤销」恢复');});
  $('add-event').addEventListener('click',()=>openEditor((new Date().getDay()+6)%7));
  $('show-routines').addEventListener('change',()=>{cancelGestures();clearSelection();state.view.showRoutines=$('show-routines').checked;persist();render();});
  $('fold-routines').addEventListener('change',()=>{cancelGestures();clearSelection();state.view.foldRoutines=$('fold-routines').checked;persist();render();});
  $('undo-btn').addEventListener('click',undo);
  $('print-btn').addEventListener('click',()=>window.print());
  initCategories();
  render();
  return () => {
    controller.abort();
    cancelGestures();
    clearTimeout(toastTimer);
    host.remove();
  };
}

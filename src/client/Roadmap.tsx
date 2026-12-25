import { useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, Check, Clock3, Coffee, Pencil, Plus, Printer, Search, X } from 'lucide-react';
import { quadrants, type MatrixItem } from '../shared/roadmap';
import { displayItem } from './matrix';
import { usePreferences, useTranslation } from './preferences';
import { ROADMAP_UI } from './roadmap-data';
import { useMatrix } from './useMatrix';

const icons = { do: Clock3, plan: CalendarDays, delegate: ArrowUpRight, drop: Coffee };
const previewSize = 5;

export function Roadmap({ remote }: { remote: boolean }) {
  const { locale } = usePreferences();
  const t = useTranslation();
  const { board, save, phase, retry } = useMatrix(remote);
  const [query, setQuery] = useState('');
  const [hideDone, setHideDone] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [editing, setEditing] = useState<MatrixItem>();
  const dialog = useRef<HTMLDialogElement>(null);
  const names = {
    do: t('重要且紧急', '重要・緊急', 'Important & urgent'),
    plan: t('重要不紧急', '重要・非緊急', 'Important, not urgent'),
    delegate: t('紧急不重要', '緊急・非重要', 'Urgent, not important'),
    drop: t('不重要不紧急', '非重要・非緊急', 'Neither important nor urgent'),
  };
  const actions = {
    do: t('立即处理', '今すぐ実行', 'Do now'),
    plan: t('安排时间', '計画する', 'Schedule'),
    delegate: t('委托他人', '任せる', 'Delegate'),
    drop: t('暂缓或舍弃', '保留・削除', 'Defer or drop'),
  };
  const refresh = <button onClick={() => location.reload()}>{ROADMAP_UI.refreshSync[locale]}</button>;
  if (!board) return phase === 'unavailable'
    ? <p role="alert">{t('无法读取四象限，原记录已保留。', '読み込みに失敗しました。', 'Cannot load the matrix.')}{refresh}</p>
    : <p role="status">{ROADMAP_UI.loadingStatus[locale]}</p>;

  const completed = new Set(board.completedIds);
  const tasks = board.items.map(item => displayItem(item, locale));
  const done = tasks.filter(item => completed.has(item.id)).length;
  const current = editing && displayItem(editing, locale);
  const existing = board.items.some(item => item.id === editing?.id);
  const blocked = phase === 'conflict' || phase === 'failed';
  const status = phase === 'saving' ? ROADMAP_UI.savingServer : remote ? ROADMAP_UI.savedServer : ROADMAP_UI.savedLocal;
  const search = query.trim().toLowerCase();
  const add = t('添加事项', '項目を追加', 'Add item');
  const edit = t('编辑事项', '項目を編集', 'Edit item');

  function open(item: MatrixItem) {
    setEditing(item);
    dialog.current?.showModal();
  }

  return <section className="matrix" aria-labelledby="matrix-title">
    <div className="matrix-tools" id="matrix-tools">
      <h2 id="matrix-title">{t('优先级四象限', '優先度マトリクス', 'Priority matrix')}</h2>
      <span className="mx-count">{ROADMAP_UI.completed(done, tasks.length)[locale]}</span>
      <small role="status">{blocked ? ROADMAP_UI.unsynced[locale] : status[locale]}</small>
      <div className="mx-filters">
        <label className="mx-search"><Search size={16}/><input type="search" value={query}
          placeholder={t('搜索事项或分类', '項目を検索', 'Search items')}
          aria-label={t('搜索事项', '検索', 'Search')} onChange={event => setQuery(event.target.value)}/></label>
        <button aria-pressed={hideDone} onClick={() => setHideDone(!hideDone)}>
          {hideDone && <Check size={15}/>}{t('只看待办', '未完了のみ', 'Open only')}
        </button>
        <button aria-label={ROADMAP_UI.print[locale]} onClick={() => window.print()}><Printer size={17}/></button>
      </div>
    </div>
    {blocked && <div role="alert">
      {phase === 'conflict' ? <>{ROADMAP_UI.conflict[locale]} · {t('请先保留本页改动，再刷新读取服务器版本。', '変更を控えてから更新してください。', 'Copy your changes before refreshing.')}{refresh}</>
        : <>{t('保存失败，请重试。', '保存できません。', 'Save failed.')}<button onClick={() => void retry()}>{t('重试', '再試行', 'Retry')}</button></>}
    </div>}
    <div className="matrix-grid">
      {quadrants.map(quadrant => {
        const Icon = icons[quadrant];
        const group = tasks.filter(task => task.quadrant === quadrant);
        const count = group.filter(task => completed.has(task.id)).length;
        const visible = group.filter(task =>
          !(hideDone && completed.has(task.id)) &&
          [task.title, task.category, task.notes].some(text => text.toLowerCase().includes(search))
        ).sort((a, b) => Number(completed.has(a.id)) - Number(completed.has(b.id)));
        const full = expanded.includes(quadrant);
        return <section key={quadrant} className={'mx-panel mx-' + quadrant} aria-label={names[quadrant]}>
          <header>
            <span className="mx-icon"><Icon size={19}/></span>
            <div><h3>{names[quadrant]}</h3><small>{actions[quadrant]}</small></div>
            <span className="mx-ratio">{count} / {group.length}</span>
            <button disabled={blocked || tasks.length >= 1000} aria-label={names[quadrant] + ' ' + add}
              onClick={() => open({ id: crypto.randomUUID(), title: '', quadrant })}><Plus size={20}/></button>
          </header>
          <ul>
            {visible.map((item, index) => <li key={item.id}
              className={!full && index >= previewSize ? 'mx-more' : ''}>
              <input type="checkbox" aria-label={item.title} checked={completed.has(item.id)} disabled={blocked}
                onChange={() => {
                  const ids = completed.has(item.id)
                    ? board.completedIds.filter(id => id !== item.id) : [...board.completedIds, item.id];
                  save({ ...board, completedIds: ids });
                }}/>
              <button className="mx-entry" onClick={() => open(board.items.find(row => row.id === item.id)!)}>
                <span>{item.title}</span>
                {item.category && <small>{item.category}</small>}
                <Pencil size={15}/>
              </button>
            </li>)}
          </ul>
          {!visible.length && <p>{search || hideDone ? t('没有符合条件的事项', '該当なし', 'No matching items') :
            t('暂无事项', '項目なし', 'No items yet')}</p>}
          {visible.length > previewSize && <button className="mx-expand" aria-expanded={full}
            onClick={() => setExpanded(full ? expanded.filter(key => key !== quadrant) : [...expanded, quadrant])}>
            {full ? t('收起', '閉じる', 'Show less') : t(`展开剩余 ${visible.length - previewSize} 项`, 'すべて表示', 'Show all')}
          </button>}
        </section>;
      })}
    </div>
    <dialog id="matrix-editor" ref={dialog} aria-labelledby="mx-heading" onClose={() => setEditing(undefined)}>
      {editing && current && <form key={editing.id} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const item = { ...editing, quadrant: data.get('quadrant') as MatrixItem['quadrant'] };
        for (const field of ['title', 'notes', 'category'] as const) {
          const value = String(data.get(field)).trim();
          if (value !== current[field]) item[field] = value;
        }
        const items = existing ? board.items.map(row => row.id === item.id ? item : row) : [item, ...board.items];
        save({ ...board, items });
        setQuery('');
        if (!expanded.includes(item.quadrant)) setExpanded([...expanded, item.quadrant]);
        dialog.current?.close();
      }}>
        <header><h3 id="mx-heading">{existing ? edit : add}</h3>
          <button type="button" aria-label={t('关闭', '閉じる', 'Close')} onClick={() => dialog.current?.close()}><X size={18}/></button>
        </header>
        <label className="mx-field">{t('事项', '項目', 'Title')}<input autoFocus required pattern=".*\S.*" name="title" maxLength={240} defaultValue={current.title}/></label>
        <label className="mx-field">{t('象限', '象限', 'Quadrant')}<select name="quadrant" defaultValue={current.quadrant}>
          {quadrants.map(key => <option value={key} key={key}>{names[key]} · {actions[key]}</option>)}
        </select></label>
        <label className="mx-field">{t('分类', '分類', 'Category')}<input name="category" maxLength={80} defaultValue={current.category}/></label>
        <label className="mx-field">{t('备注', 'メモ', 'Notes')}<textarea name="notes" rows={4} maxLength={2000} defaultValue={current.notes}/></label>
        {current.resources && <div className="mx-links">{current.resources.map((part, i) =>
          'href' in part ? <a key={i} href={part.href} target="_blank" rel="noopener noreferrer">{part.label[locale]}</a> : part[locale])}</div>}
        <footer>
          {existing && <button disabled={blocked} type="button" className="mx-delete" onClick={() => {
            if (!confirm(t('确定删除这项及其完成记录？', 'この項目を削除しますか？', 'Delete this item and its progress?'))) return;
            save({ ...board, items: board.items.filter(row => row.id !== editing.id),
              completedIds: board.completedIds.filter(id => id !== editing.id) });
            dialog.current?.close();
          }}>{t('删除', '削除', 'Delete')}</button>}
          <button type="button" onClick={() => dialog.current?.close()}>{t('取消', 'キャンセル', 'Cancel')}</button>
          <button className="mx-save" disabled={blocked}>{t('保存', '保存', 'Save')}</button>
        </footer>
      </form>}
    </dialog>
  </section>;
}

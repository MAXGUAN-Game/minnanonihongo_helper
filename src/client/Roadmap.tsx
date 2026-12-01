import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Briefcase, ChevronDown, Palette, Printer, RotateCcw } from 'lucide-react';
import { api, ClientApiError } from './api';
import type { RoadmapDocument, RoadmapState } from '../shared/roadmap';
import {
  ALL_TRACKS,
  OFF_WORK_TRACK,
  REVIEW_PRINCIPLE,
  ROADMAP_PAGE_TITLE,
  STARTUP_CHECKLIST,
  WORK_TRACK,
  type RoadmapModule,
  type RoadmapTrack,
  type TextPart,
} from './roadmap-data';

const LOCAL_STORAGE_KEY = 'ta-roadmap-progress-v1';

function readLocalCompleted(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || 'null');
    if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === 'string');
    if (raw && Array.isArray(raw.completedIds)) {
      return raw.completedIds.filter((item: unknown): item is string => typeof item === 'string');
    }
  } catch { /* Storage can be unavailable in private browsing. */ }
  return [];
}

function writeLocalCompleted(ids: string[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ version: 1, completedIds: ids }));
  } catch { /* Ignore storage quota/privacy failures. */ }
}

function renderParts(parts: TextPart[]) {
  return parts.map((part, index) => {
    if (typeof part === 'string') return <React.Fragment key={index}>{part}</React.Fragment>;
    return (
      <a
        key={part.href + index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="roadmap-link"
      >
        {part.label}
      </a>
    );
  });
}

function ModuleAccordion({
  module,
  expanded,
  onToggleExpand,
  completed,
  onToggleItem,
}: {
  module: RoadmapModule;
  expanded: boolean;
  onToggleExpand: (id: string) => void;
  completed: Set<string>;
  onToggleItem: (id: string) => void;
}) {
  const doneCount = module.items.filter(item => completed.has(item.id)).length;
  const totalCount = module.items.length;
  const allDone = totalCount > 0 && doneCount === totalCount;
  const panelId = `roadmap-panel-${module.id}`;

  return (
    <div className={`roadmap-module${expanded ? ' is-open' : ''}${allDone ? ' is-complete' : ''}`}>
      <button
        type="button"
        className="roadmap-module-trigger"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => onToggleExpand(module.id)}
      >
        <span className="roadmap-module-main">
          <span className="roadmap-module-title">{module.title}</span>
          <span className={`roadmap-tag tone-${module.tone}`}>{module.tag}</span>
          {module.allocation && <span className="roadmap-alloc-chip">{module.allocation}</span>}
        </span>
        <span className="roadmap-module-meta">
          <span className="roadmap-ratio">{doneCount} / {totalCount}</span>
          <ChevronDown size={17} className="roadmap-chevron" aria-hidden="true"/>
        </span>
      </button>

      {expanded && (
        <div id={panelId} className="roadmap-module-body">
          <p className="roadmap-module-goal">{module.goal}</p>
          <ul className="roadmap-item-list">
            {module.items.map(item => {
              const done = completed.has(item.id);
              return (
                <li key={item.id} className={`roadmap-item${done ? ' is-done' : ''}`}>
                  <label className="roadmap-item-label">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => onToggleItem(item.id)}
                    />
                    <span className="roadmap-item-content">
                      <span className="roadmap-item-title">{item.title}</span>
                      {item.resources && item.resources.length > 0 && (
                        <span className="roadmap-item-resources">{renderParts(item.resources)}</span>
                      )}
                      <span className="roadmap-item-focus">{item.focus}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {module.practice && (
            <div className="roadmap-detail-block">
              <h4>{module.practice.title}</h4>
              <p>{module.practice.body}</p>
            </div>
          )}
          {module.acceptance && (
            <div className="roadmap-note">
              <strong>{module.acceptance.title}：</strong>
              {module.acceptance.body}
            </div>
          )}
          {module.footnote && <p className="roadmap-footnote">{module.footnote}</p>}
        </div>
      )}
    </div>
  );
}

function TrackColumn({
  track,
  expandedIds,
  onToggleExpand,
  completed,
  onToggleItem,
}: {
  track: RoadmapTrack;
  expandedIds: Set<string>;
  onToggleExpand: (id: string) => void;
  completed: Set<string>;
  onToggleItem: (id: string) => void;
}) {
  const trackItems = track.modules.flatMap(module => module.items);
  const doneCount = trackItems.filter(item => completed.has(item.id)).length;
  const Icon = track.id === 'work' ? Briefcase : Palette;

  return (
    <section className="roadmap-track" aria-labelledby={`track-heading-${track.id}`}>
      <header className="roadmap-track-head">
        <div className="roadmap-track-icon" aria-hidden="true">
          <Icon size={20} strokeWidth={1.8}/>
        </div>
        <div className="roadmap-track-heading-row">
          <div>
            <h2 id={`track-heading-${track.id}`}>{track.title}</h2>
            <p className="roadmap-track-subtitle">{track.subtitle}</p>
          </div>
          <span className="roadmap-track-count">{doneCount} / {trackItems.length}</span>
        </div>

        {track.allocation && (
          <div className="roadmap-allocation">
            <div
              className="roadmap-bar"
              role="img"
              aria-label="工作内学习时间：C# 45%，三维美术 45%，图形学 10%"
            >
              {track.allocation.map(segment => (
                <span
                  key={segment.label}
                  style={{ flexBasis: `${segment.percent}%`, background: segment.token }}
                />
              ))}
            </div>
            <div className="roadmap-legend">
              {track.allocation.map(segment => (
                <span key={segment.label} className="roadmap-legend-item">
                  <span className="roadmap-swatch" style={{ background: segment.token }} aria-hidden="true"/>
                  {segment.label}
                </span>
              ))}
            </div>
            {track.allocationNote && <p className="roadmap-footnote">{track.allocationNote}</p>}
          </div>
        )}
      </header>

      <div className="roadmap-module-list">
        {track.modules.map(module => (
          <ModuleAccordion
            key={module.id}
            module={module}
            expanded={expandedIds.has(module.id)}
            onToggleExpand={onToggleExpand}
            completed={completed}
            onToggleItem={onToggleItem}
          />
        ))}
      </div>

      {track.footnote && <p className="roadmap-track-foot">{track.footnote}</p>}
    </section>
  );
}

export function Roadmap({ remote = false }: { remote?: boolean }) {
  const [completedIds, setCompletedIds] = useState<string[]>(() => (remote ? [] : readLocalCompleted()));
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(remote);
  const [syncStatus, setSyncStatus] = useState(remote ? '读取进度中' : '已保存在本机');
  const [syncError, setSyncError] = useState('');
  const [conflict, setConflict] = useState(false);

  const revisionRef = useRef<string | null>(null);
  const queuedRef = useRef<string[] | null>(null);
  const flushingRef = useRef(false);
  const mountedRef = useRef(true);

  const loadRemote = useCallback(async () => {
    if (!remote) return;
    setLoading(true);
    setSyncError('');
    setConflict(false);
    setSyncStatus('读取进度中');
    try {
      const doc = await api<RoadmapDocument>('/roadmap');
      if (!mountedRef.current) return;
      revisionRef.current = doc.revision;
      const ids = doc.state?.completedIds ?? [];
      setCompletedIds(ids);
      writeLocalCompleted(ids);
      setSyncStatus('已同步服务器');
    } catch (error) {
      if (!mountedRef.current) return;
      const fallback = readLocalCompleted();
      setCompletedIds(fallback);
      setSyncError(error instanceof Error ? error.message : '读取服务器进度失败，已显示本机缓存。');
      setSyncStatus('暂未同步');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [remote]);

  const flushRemote = useCallback(async () => {
    if (!remote || flushingRef.current || !queuedRef.current) return;
    flushingRef.current = true;
    try {
      while (queuedRef.current) {
        const nextIds = queuedRef.current;
        queuedRef.current = null;
        if (mountedRef.current) {
          setSyncStatus('正在保存');
          setSyncError('');
        }
        try {
          const state: RoadmapState = {
            version: 1,
            completedIds: nextIds,
            updatedAt: new Date().toISOString(),
          };
          const saved = await api<RoadmapDocument>('/roadmap', {
            method: 'PUT',
            body: JSON.stringify({ revision: revisionRef.current, state }),
          });
          revisionRef.current = saved.revision;
        } catch (error) {
          if (!queuedRef.current) queuedRef.current = nextIds;
          if (mountedRef.current) {
            const isConflict = error instanceof ClientApiError && error.status === 409;
            setConflict(isConflict);
            setSyncError(
              isConflict
                ? error.message
                : '暂未同步到服务器，本机改动已保留。联网后会自动重试。',
            );
            setSyncStatus(isConflict ? '进度冲突' : '待同步');
          }
          return;
        }
      }
      if (mountedRef.current) {
        setConflict(false);
        setSyncError('');
        setSyncStatus('已同步服务器');
      }
    } finally {
      flushingRef.current = false;
    }
  }, [remote]);

  useEffect(() => {
    mountedRef.current = true;
    if (remote) void loadRemote();
    const onOnline = () => {
      if (remote && queuedRef.current && !conflict) void flushRemote();
    };
    window.addEventListener('online', onOnline);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('online', onOnline);
    };
  }, [remote, loadRemote, flushRemote, conflict]);

  const toggleItem = useCallback((id: string) => {
    setCompletedIds(previous => {
      const next = previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id];
      writeLocalCompleted(next);
      if (remote) {
        queuedRef.current = next;
        if (!conflict) void flushRemote();
      } else {
        setSyncStatus('已保存在本机');
      }
      return next;
    });
  }, [remote, conflict, flushRemote]);

  const allModuleIds = ALL_TRACKS.flatMap(track => track.modules.map(module => module.id));
  const allExpanded = allModuleIds.every(id => expandedIds.has(id));

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleExpandAll = useCallback(() => {
    setExpandedIds(previous =>
      allModuleIds.every(id => previous.has(id)) ? new Set() : new Set(allModuleIds),
    );
  }, [allModuleIds]);

  const completed = new Set(completedIds);
  const allItemIds = [
    ...WORK_TRACK.modules.flatMap(module => module.items.map(item => item.id)),
    ...OFF_WORK_TRACK.modules.flatMap(module => module.items.map(item => item.id)),
    ...STARTUP_CHECKLIST.map(item => item.id),
  ];
  const totalDone = allItemIds.filter(id => completed.has(id)).length;
  const startupDone = STARTUP_CHECKLIST.filter(item => completed.has(item.id)).length;

  return (
    <div className="roadmap-page">
      <header className="roadmap-toolbar">
        <div className="roadmap-toolbar-title">
          <h1 tabIndex={-1}>{ROADMAP_PAGE_TITLE}</h1>
          <span className="roadmap-summary-count" role="status">
            已完成 {totalDone} / {allItemIds.length}
          </span>
          <span className="roadmap-sync-text">{syncStatus}</span>
        </div>
        <div className="roadmap-toolbar-actions">
          <button
            type="button"
            className="roadmap-action-btn"
            onClick={toggleExpandAll}
          >
            {allExpanded ? '全部收起' : '全部展开'}
          </button>
          <button
            type="button"
            className="roadmap-action-btn is-ghost"
            onClick={() => window.print()}
          >
            <Printer size={15} aria-hidden="true"/>
            打印
          </button>
        </div>
      </header>

      {syncError && (
        <div role="alert" className="roadmap-alert">
          <span>{syncError}</span>
          <button type="button" className="roadmap-action-btn" onClick={() => void loadRemote()}>
            <RotateCcw size={15} aria-hidden="true"/>
            刷新同步
          </button>
        </div>
      )}

      {loading && (
        <div className="roadmap-skeleton" role="status" aria-label="正在读取服务器上的路线进度">
          <div className="roadmap-skeleton-col"/>
          <div className="roadmap-skeleton-col"/>
        </div>
      )}

      <div className="roadmap-columns">
        <TrackColumn
          track={WORK_TRACK}
          expandedIds={expandedIds}
          onToggleExpand={toggleExpand}
          completed={completed}
          onToggleItem={toggleItem}
        />
        <TrackColumn
          track={OFF_WORK_TRACK}
          expandedIds={expandedIds}
          onToggleExpand={toggleExpand}
          completed={completed}
          onToggleItem={toggleItem}
        />
      </div>

      <section className="roadmap-startup" aria-labelledby="roadmap-startup-heading">
        <div className="roadmap-startup-head">
          <h2 id="roadmap-startup-heading">当前启动清单</h2>
          <span className="roadmap-track-count">{startupDone} / {STARTUP_CHECKLIST.length}</span>
        </div>
        <div className="roadmap-checks">
          {STARTUP_CHECKLIST.map(item => {
            const done = completed.has(item.id);
            return (
              <label key={item.id} className={done ? 'is-done' : ''}>
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => toggleItem(item.id)}
                />
                <span>
                  <strong>{item.prefix}</strong>
                  {item.text}
                </span>
              </label>
            );
          })}
        </div>
        <div className="roadmap-note">
          <strong>{REVIEW_PRINCIPLE.title}</strong>
          {REVIEW_PRINCIPLE.body}
        </div>
        <p className="roadmap-footnote">{REVIEW_PRINCIPLE.sub}</p>
      </section>
    </div>
  );
}

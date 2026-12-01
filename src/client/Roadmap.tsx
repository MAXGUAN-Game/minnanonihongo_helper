import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Printer, RotateCcw } from 'lucide-react';
import { api, ClientApiError } from './api';
import type { RoadmapDocument, RoadmapState } from '../shared/roadmap';
import {
  ART_PIPELINE_SECTION,
  CSHARP_SECTION,
  DEEPENING_SECTION,
  OFF_WORK_SECTION,
  PRIORITY_ROWS,
  ROADMAP_HEADER,
  STARTUP_CHECKLIST,
  STARTUP_FOOTER,
  STRATEGY_SECTION,
  TIME_ALLOCATION,
  TIME_ALLOCATION_SUB,
  type RoadmapModuleRow,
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
        <ExternalLink size={12} aria-hidden="true"/>
      </a>
    );
  });
}

function ModuleTable({
  rows,
  completed,
  onToggle,
  col1Label,
  col2Label,
  col3Label,
}: {
  rows: RoadmapModuleRow[];
  completed: Set<string>;
  onToggle: (id: string) => void;
  col1Label: string;
  col2Label: string;
  col3Label: string;
}) {
  return (
    <div className="roadmap-tablewrap">
      <table>
        <thead>
          <tr>
            <th className="roadmap-check-col" aria-label="完成状态">进度</th>
            <th>{col1Label}</th>
            <th>{col2Label}</th>
            <th>{col3Label}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const done = completed.has(row.id);
            return (
              <tr key={row.id} className={done ? 'is-done' : ''}>
                <td className="roadmap-check-col">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => onToggle(row.id)}
                    aria-label={`标记「${row.title}」为已完成`}
                  />
                </td>
                <td className="roadmap-col-title">{row.title}</td>
                <td>{renderParts(row.resources)}</td>
                <td>{row.focus}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Roadmap({ remote = false }: { remote?: boolean }) {
  const [completedIds, setCompletedIds] = useState<string[]>(() => (remote ? [] : readLocalCompleted()));
  const [loading, setLoading] = useState(remote);
  const [syncStatus, setSyncStatus] = useState(remote ? '正在读取进度…' : '已保存在本机');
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
    setSyncStatus('正在读取进度…');
    try {
      const doc = await api<RoadmapDocument>('/roadmap');
      if (!mountedRef.current) return;
      revisionRef.current = doc.revision;
      const ids = doc.state?.completedIds ?? [];
      setCompletedIds(ids);
      writeLocalCompleted(ids);
      setSyncStatus('已保存到服务器');
    } catch (error) {
      if (!mountedRef.current) return;
      const fallback = readLocalCompleted();
      setCompletedIds(fallback);
      setSyncError(error instanceof Error ? error.message : '读取服务器进度失败，已显示本机缓存。');
      setSyncStatus('暂未同步到服务器');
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
          setSyncStatus('正在保存到服务器…');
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
            setSyncStatus(isConflict ? '检测到进度冲突' : '待同步');
          }
          return;
        }
      }
      if (mountedRef.current) {
        setConflict(false);
        setSyncError('');
        setSyncStatus('已保存到服务器');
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

  const completed = new Set(completedIds);
  const csharpDone = CSHARP_SECTION.rows.filter(row => completed.has(row.id)).length;
  const artDone = ART_PIPELINE_SECTION.rows.filter(row => completed.has(row.id)).length;
  const deepDone = DEEPENING_SECTION.rows.filter(row => completed.has(row.id)).length;
  const startupDone = STARTUP_CHECKLIST.filter(item => completed.has(item.id)).length;
  const totalCheckable =
    CSHARP_SECTION.rows.length +
    ART_PIPELINE_SECTION.rows.length +
    DEEPENING_SECTION.rows.length +
    STARTUP_CHECKLIST.length;
  const totalDone = csharpDone + artDone + deepDone + startupDone;

  return (
    <div className="roadmap-page">
      <header className="roadmap-hero">
        <div className="roadmap-hero-top">
          <div className="roadmap-eyebrow">{ROADMAP_HEADER.eyebrow}</div>
          <div className="roadmap-hero-actions">
            <span className="roadmap-sync-badge" role="status">
              已完成 {totalDone} / {totalCheckable} · {syncStatus}
            </span>
            <button
              type="button"
              className="roadmap-print-btn"
              onClick={() => window.print()}
            >
              <Printer size={15} aria-hidden="true"/>
              打印 / 保存 PDF
            </button>
          </div>
        </div>
        <h1 tabIndex={-1}>{ROADMAP_HEADER.title}</h1>
        <p className="roadmap-subtitle">{ROADMAP_HEADER.subtitle} · {ROADMAP_HEADER.tagline}</p>
        <p className="roadmap-goal">{ROADMAP_HEADER.goal}</p>
      </header>

      {syncError && (
        <div role="alert" className="roadmap-alert">
          <span>{syncError}</span>
          <button type="button" className="tool-button" onClick={() => void loadRemote()}>
            <RotateCcw size={15} aria-hidden="true"/>
            刷新同步
          </button>
        </div>
      )}

      {loading && (
        <p role="status" className="roadmap-sub">正在读取服务器上的路线进度…</p>
      )}

      <section className="roadmap-section">
        <h2>01 / 核心策略</h2>
        <p>{STRATEGY_SECTION.lead}</p>
        <div className="roadmap-cols">
          {STRATEGY_SECTION.panels.map(panel => (
            <div className="roadmap-panel" key={panel.title}>
              <h3>{panel.title}</h3>
              <p>{panel.body}</p>
              <p className="roadmap-sub">{panel.sub}</p>
            </div>
          ))}
        </div>
        <div className="roadmap-note">
          <strong>{STRATEGY_SECTION.noteTitle}</strong>
          {STRATEGY_SECTION.noteBody}
        </div>
      </section>

      <section className="roadmap-section">
        <h2>02 / 工作内学习优先级</h2>
        <div className="roadmap-tablewrap">
          <table>
            <thead>
              <tr>
                <th>优先级</th>
                <th>方向</th>
                <th>核心目标</th>
              </tr>
            </thead>
            <tbody>
              {PRIORITY_ROWS.map(row => (
                <tr key={row.area}>
                  <td><span className={`roadmap-tag tone-${row.tone}`}>{row.tag}</span></td>
                  <td className="roadmap-col-title">{row.area}</td>
                  <td>{row.goal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div
          className="roadmap-bar"
          role="img"
          aria-label="工作内学习时间：C# 45%，三维美术45%，图形学10%"
        >
          {TIME_ALLOCATION.map(item => (
            <span
              key={item.label}
              style={{ width: `${item.percent}%`, background: item.color }}
            />
          ))}
        </div>
        <div className="roadmap-legend">
          {TIME_ALLOCATION.map(item => (
            <span key={item.label}>
              <i className="roadmap-dot" style={{ background: item.color }}/>
              {item.label}
            </span>
          ))}
        </div>
        <p className="roadmap-sub">{TIME_ALLOCATION_SUB}</p>
      </section>

      <section className="roadmap-section">
        <div className="roadmap-section-head">
          <h2>03 / P0 · C# 与软件工程</h2>
          <span className="roadmap-progress-pill">{csharpDone} / {CSHARP_SECTION.rows.length}</span>
        </div>
        <p>{CSHARP_SECTION.goal}</p>
        <ModuleTable
          rows={CSHARP_SECTION.rows}
          completed={completed}
          onToggle={toggleItem}
          col1Label="顺序 / 模块"
          col2Label="课程与资料"
          col3Label="掌握重点"
        />
        <h3 className="roadmap-subhead">{CSHARP_SECTION.practiceTitle}</h3>
        <p>{CSHARP_SECTION.practiceBody}</p>
        <div className="roadmap-note">
          <strong>{CSHARP_SECTION.noteTitle}</strong>
          {CSHARP_SECTION.noteBody}
        </div>
      </section>

      <section className="roadmap-section">
        <div className="roadmap-section-head">
          <h2>04 / P0 · 三维美术全流程</h2>
          <span className="roadmap-progress-pill">{artDone} / {ART_PIPELINE_SECTION.rows.length}</span>
        </div>
        <p>{ART_PIPELINE_SECTION.goal}</p>
        <ModuleTable
          rows={ART_PIPELINE_SECTION.rows}
          completed={completed}
          onToggle={toggleItem}
          col1Label="顺序 / 模块"
          col2Label="课程与资料"
          col3Label="学习成果"
        />
        <div className="roadmap-note">
          <strong>{ART_PIPELINE_SECTION.noteTitle}</strong>
          {ART_PIPELINE_SECTION.noteBody}
        </div>
        <p className="roadmap-sub">{ART_PIPELINE_SECTION.sub}</p>
      </section>

      <section className="roadmap-section">
        <div className="roadmap-section-head">
          <h2>05 / P1–P2 · 后续技术深化</h2>
          <span className="roadmap-progress-pill">{deepDone} / {DEEPENING_SECTION.rows.length}</span>
        </div>
        <ModuleTable
          rows={DEEPENING_SECTION.rows}
          completed={completed}
          onToggle={toggleItem}
          col1Label="模块"
          col2Label="学习资料"
          col3Label="内容"
        />
      </section>

      <section className="roadmap-section">
        <h2>06 / 工作外 · 创作与语言</h2>
        <div className="roadmap-tablewrap">
          <table>
            <thead>
              <tr>
                <th>方向</th>
                <th>现阶段安排</th>
              </tr>
            </thead>
            <tbody>
              {OFF_WORK_SECTION.rows.map(row => (
                <tr key={row.area}>
                  <td className="roadmap-col-title">{row.area}</td>
                  <td>{row.plan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="roadmap-sub">{OFF_WORK_SECTION.sub}</p>
      </section>

      <section className="roadmap-section">
        <div className="roadmap-section-head">
          <h2>07 / 当前启动清单</h2>
          <span className="roadmap-progress-pill">{startupDone} / {STARTUP_CHECKLIST.length}</span>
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
          <strong>{STARTUP_FOOTER.noteTitle}</strong>
          {STARTUP_FOOTER.noteBody}
        </div>
        <p className="roadmap-sub">{STARTUP_FOOTER.sub}</p>
      </section>

      <footer className="roadmap-footer">{ROADMAP_HEADER.footer}</footer>
    </div>
  );
}

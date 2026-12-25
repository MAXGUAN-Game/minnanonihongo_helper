import { useCallback, useEffect, useRef, useState } from 'react';
import { roadmapStateSchema, type MatrixState, type RoadmapDocument } from '../shared/roadmap';
import { api, ClientApiError } from './api';
import { toMatrix } from './matrix';

const localKey = 'ta-roadmap-progress-v1';
const pendingKey = 'ta-roadmap-pending-v2';

function readLocal() {
  const raw = JSON.parse(localStorage.getItem(localKey) ?? 'null');
  const state = Array.isArray(raw) ? { version: 1, completedIds: raw } : raw;
  return toMatrix(state === null ? null : roadmapStateSchema.parse(state));
}

// Keep unsent edits in this tab only. Never replay them against a newer server revision.
function readDraft(revision: string | null) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null');
    if (draft?.revision !== revision) return null;
    const state = roadmapStateSchema.parse(draft.state);
    return state.version === 2 ? state : null;
  } catch {
    return null;
  }
}

function rememberDraft(body: string) {
  try { sessionStorage.setItem(pendingKey, body); } catch { /* Server save still possible. */ }
}

export function useMatrix(remote: boolean) {
  const [board, setBoard] = useState<MatrixState>();
  const [phase, setPhase] = useState<'loading' | 'saved' | 'saving' | 'failed' | 'conflict' | 'unavailable'>('loading');
  const revision = useRef<string | null>(null);
  const pending = useRef<MatrixState | null>(null);
  const busy = useRef(false);

  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setPhase('saving');
    try {
      while (pending.current) {
        const state = pending.current;
        const body = JSON.stringify({ revision: revision.current, state });
        if (remote) {
          rememberDraft(body);
          const saved = await api<RoadmapDocument>('/roadmap', { method: 'PUT', body });
          revision.current = saved.revision;
          try {
            if (sessionStorage.getItem(pendingKey) === body) sessionStorage.removeItem(pendingKey);
          } catch { /* Saved on server. */ }
        } else {
          localStorage.setItem(localKey, JSON.stringify(state));
        }
        if (pending.current === state) pending.current = null;
      }
      setPhase('saved');
    } catch (error) {
      setPhase(error instanceof ClientApiError && error.status === 409 ? 'conflict' : 'failed');
    } finally {
      busy.current = false;
    }
  }, [remote]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const doc = remote ? await api<RoadmapDocument>('/roadmap') : null;
        if (!active) return;
        revision.current = doc?.revision ?? null;
        pending.current = doc ? readDraft(doc.revision) : null;
        setBoard(pending.current ?? (doc ? toMatrix(doc.state) : readLocal()));
        setPhase(pending.current ? 'failed' : 'saved');
      } catch {
        if (active) setPhase('unavailable');
      }
    }
    void load();
    return () => { active = false; };
  }, [remote]);

  useEffect(() => {
    if (phase !== 'failed') return;
    const retry = () => void flush();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [phase, flush]);

  function save(next: MatrixState) {
    pending.current = { ...next, updatedAt: new Date().toISOString() };
    if (remote && busy.current) rememberDraft(JSON.stringify({ revision: revision.current, state: pending.current }));
    setBoard(pending.current);
    void flush();
  }
  return { board, save, phase, retry: flush };
}

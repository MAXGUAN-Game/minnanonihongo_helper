import { describe, it, expect } from 'vitest';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildApp } from '../src/server/app';
import { deploymentConfig } from '../src/server/deployment';
import { authEnvironment } from './auth-fixture';

const state = { version: 2, activeWeek: '2026-11-16', events: [{ id: 'stable-1', day: 0, start: 520, end: 540, category: 'japanese', title: '复习', notes: '保留备注' }], view: { filter: 'all', showRoutines: false, foldRoutines: false }, legacyWeeks: {} };
describe('server schedule storage', () => {
  it('requires application authentication before reading or saving the plan', async () => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-schedule-auth-'));
    const origin = 'https://study.example.com', token = 'proxy-token-test-only-'.repeat(3);
    const app = buildApp({ dataDir: temporary, deployment: deploymentConfig({ DEPLOYMENT: 'web', APP_PUBLIC_ORIGIN: origin, APP_PROXY_TOKEN: token, ...authEnvironment }) });
    const headers = { host: 'study.example.com', origin, 'x-nihongo-proxy': token };
    try {
      expect((await app.inject({ url: '/api/schedule', headers })).statusCode).toBe(401);
      expect((await app.inject({ method: 'PUT', url: '/api/schedule', headers, payload: { revision: null, state } })).statusCode).toBe(401);
      const login = await app.inject({ method: 'POST', url: '/api/auth/login', headers, payload: { username: 'learner', password: 'fixture-password-only' } });
      expect(login.statusCode).toBe(200);
      const cookie = String(login.headers['set-cookie']).split(';')[0];
      expect((await app.inject({ method: 'PUT', url: '/api/schedule', headers: { ...headers, cookie }, payload: { revision: null, state } })).statusCode).toBe(200);
    } finally { await app.close(); await rm(temporary, { recursive: true, force: true }); }
  });
  it('persists stable IDs and legacy data across restarts, rejecting stale and concurrent saves', async () => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-schedule-api-'));
    let app = buildApp({ dataDir: temporary });
    const headers = { host: '127.0.0.1' };
    try {
      expect((await app.inject({ url: '/api/schedule', headers })).json()).toEqual({ revision: null, state: null });
      const saved = (await app.inject({ method: 'PUT', url: '/api/schedule', headers, payload: { revision: null, state } })).json();
      expect(saved.state).toEqual(state); expect(saved.revision).toMatch(/^[a-f0-9]{64}$/);
      await app.close(); app = buildApp({ dataDir: temporary });
      expect((await app.inject({ url: '/api/schedule', headers })).json()).toEqual(saved);
      const changed = { ...state, events: [{ ...state.events[0], notes: '新设备更新' }] };
      const stale = await app.inject({ method: 'PUT', url: '/api/schedule', headers, payload: { revision: null, state: changed } });
      expect(stale.statusCode).toBe(409);
      const responses = await Promise.all(['设备一', '设备二'].map(notes => app.inject({ method: 'PUT', url: '/api/schedule', headers, payload: { revision: saved.revision, state: { ...changed, events: [{ ...changed.events[0], notes }] } } })));
      expect(responses.map(value => value.statusCode).sort()).toEqual([200, 409]);
      const latest = (await app.inject({ url: '/api/schedule', headers })).json();
      expect(latest.state.events[0].id).toBe('stable-1');
      expect(JSON.parse(await readFile(path.join(temporary, 'weekly-schedule.json'), 'utf8'))).toEqual(latest);
      const retry = await app.inject({ method: 'PUT', url: '/api/schedule', headers, payload: { revision: saved.revision, state: latest.state } });
      expect(retry.statusCode).toBe(200);
    } finally { await app.close(); await rm(temporary, { recursive: true, force: true }); }
  });
  it('keeps dated tasks across restarts and protects them against v2 and invalid writes', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'daily-plans-'));
    let app = buildApp({ dataDir: directory });
    const save = (value: unknown, revision: string | null) => app.inject({
      method: 'PUT', url: '/api/schedule', headers: { host: '127.0.0.1' },
      payload: { revision, state: value },
    });
    try {
      const original = (await save(state, null)).json();
      const task = { id: 'task', title: '透视练习', starred: true, notes: '', done: false, sourceId: 'stable-1' };
      const updated = { ...state, version: 3, dailyPlans: { '2026-12-31': [task] } };
      const saved = await save(updated, original.revision);
      expect(saved.statusCode).toBe(200);
      const revision = saved.json().revision;
      await app.close();
      app = buildApp({ dataDir: directory });
      expect((await save(state, revision)).statusCode).toBe(409);
      for (const dailyPlans of [
        { '2026-02-29': [task] },
        { '2026-12-31': [task, { ...task, id: 'other' }] },
        { '2026-12-31': [task], '2027-01-01': [task] },
        { '2026-12-31': [{ ...task, start: 600 }] },
      ]) {
        expect((await save({ ...updated, dailyPlans }, revision)).statusCode).toBe(400);
      }
      const result = await app.inject({ url: '/api/schedule', headers: { host: '127.0.0.1' } });
      expect(result.json()).toEqual({ state: updated, revision });
      const goal = { id: 'a', title: '板绘', category: 'custom:abc', target: 3, current: 1, minutes: 45 };
      const weekly = {
        ...updated, version: 4, categoryNames: { drawing_art: '手绘', 'custom:abc': '速写' },
        categoryColors: { drawing_art: '#114466' }, deletedCategories: ['jp'],
        weeklyPlans: { '2026-12-28': [goal] },
      };
      const next = await save(weekly, revision);
      expect(next.statusCode).toBe(200);
      expect(next.json().state).toEqual(weekly);
      const latest = next.json().revision;
      expect((await save(updated, latest)).statusCode).toBe(409);
      expect((await save({ ...weekly, categoryColors: { jp: 'bad' } }, latest)).statusCode).toBe(400);
      for (const weeklyPlans of [
        { '2026-12-29': [goal] },
        { '2026-12-28': [{ ...goal, minutes: 0 }] },
        { '2026-12-28': [{ ...goal, minutes: 1441 }] },
        { '2026-12-28': [goal, goal] },
        { '2026-12-28': [{ ...goal, current: 4 }] },
        { '2026-12-28': [{ ...goal, manual: 2 }] },
        { '2026-12-28': [{ ...goal, manual: 0.5 }] },
        { '2026-12-28': [{ ...goal, target: 1.5 }] },
      ]) {
        expect((await save({ ...weekly, weeklyPlans }, latest)).statusCode).toBe(400);
      }
      await app.close();
      app = buildApp({ dataDir: directory });
      const restored = await app.inject({ url: '/api/schedule', headers: { host: '127.0.0.1' } });
      expect(restored.json()).toEqual(next.json());
    } finally { await app.close(); await rm(directory, { recursive: true, force: true }); }
  });
  it('rejects invalid events and never resets a damaged existing schedule', async () => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-schedule-invalid-'));
    const app = buildApp({ dataDir: temporary });
    try {
      const response = await app.inject({ method: 'PUT', url: '/api/schedule', headers: { host: '127.0.0.1' }, payload: { revision: null, state: { ...state, events: [{ ...state.events[0], end: 100 }] } } });
      expect(response.statusCode).toBe(400);
      await writeFile(path.join(temporary, 'weekly-schedule.json'), 'damaged-test-fixture');
      expect((await app.inject({ url: '/api/schedule', headers: { host: '127.0.0.1' } })).statusCode).toBe(500);
      expect(await readFile(path.join(temporary, 'weekly-schedule.json'), 'utf8')).toBe('damaged-test-fixture');
    } finally { await app.close(); await rm(temporary, { recursive: true, force: true }); }
  });
  it('accepts the new TA roadmap categories in events and filters', async () => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-schedule-cats-'));
    const app = buildApp({ dataDir: temporary });
    const headers = { host: '127.0.0.1' };
    try {
      const next = {
        ...state,
        events: [
          { id: 'rm-1', day: 0, start: 600, end: 660, category: 'csharp_eng', title: 'C# 中高级语法', notes: '' },
          { id: 'rm-2', day: 1, start: 600, end: 660, category: 'art_3d', title: 'Maya 建模', notes: '' },
          { id: 'rm-3', day: 2, start: 1200, end: 1260, category: 'drawing_art', title: 'Krenz 透视', notes: '' },
          { id: 'rm-4', day: 5, start: 900, end: 960, category: 'personal_tech_art', title: '风格化渲染作品', notes: '' },
        ],
        view: { ...state.view, filter: 'csharp_eng' },
      };
      const saved = await app.inject({ method: 'PUT', url: '/api/schedule', headers, payload: { revision: null, state: next } });
      expect(saved.statusCode).toBe(200);
      expect(saved.json().state.events.map((e: { category: string }) => e.category)).toEqual(['csharp_eng', 'art_3d', 'drawing_art', 'personal_tech_art']);
    } finally { await app.close(); await rm(temporary, { recursive: true, force: true }); }
  });
});

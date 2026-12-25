import { describe, it, expect } from 'vitest';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { toMatrix } from '../src/client/matrix';
import { buildApp } from '../src/server/app';
import { deploymentConfig } from '../src/server/deployment';
import { authEnvironment } from './auth-fixture';
import {
  ALL_TRACKS,
  OFF_WORK_TRACK,
  ROADMAP_PAGE_TITLE,
  STARTUP_CHECKLIST,
  WORK_TRACK,
} from '../src/client/roadmap-data';

const state = {
  version: 1 as const,
  completedIds: ['start-p0-csharp', 'mod-csharp-1'],
  updatedAt: '2026-12-01T08:00:00.000Z',
};

describe('server roadmap storage', () => {
  it('requires application authentication before reading or saving roadmap progress', async () => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-roadmap-auth-'));
    const origin = 'https://study.example.com';
    const token = 'proxy-token-test-only-'.repeat(3);
    const app = buildApp({
      dataDir: temporary,
      deployment: deploymentConfig({
        DEPLOYMENT: 'web',
        APP_PUBLIC_ORIGIN: origin,
        APP_PROXY_TOKEN: token,
        ...authEnvironment,
      }),
    });
    const headers = { host: 'study.example.com', origin, 'x-nihongo-proxy': token };
    try {
      expect((await app.inject({ url: '/api/roadmap', headers })).statusCode).toBe(401);
      expect(
        (await app.inject({ method: 'PUT', url: '/api/roadmap', headers, payload: { revision: null, state } })).statusCode,
      ).toBe(401);
      const login = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers,
        payload: { username: 'learner', password: 'fixture-password-only' },
      });
      expect(login.statusCode).toBe(200);
      const cookie = String(login.headers['set-cookie']).split(';')[0];
      expect(
        (await app.inject({
          method: 'PUT',
          url: '/api/roadmap',
          headers: { ...headers, cookie },
          payload: { revision: null, state },
        })).statusCode,
      ).toBe(200);
    } finally {
      await app.close();
      await rm(temporary, { recursive: true, force: true });
    }
  });

  it('persists roadmap progress across restarts and rejects stale or concurrent saves', async () => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-roadmap-api-'));
    let app = buildApp({ dataDir: temporary });
    const headers = { host: '127.0.0.1' };
    try {
      expect((await app.inject({ url: '/api/roadmap', headers })).json()).toEqual({ revision: null, state: null });
      const saved = (
        await app.inject({ method: 'PUT', url: '/api/roadmap', headers, payload: { revision: null, state } })
      ).json();
      expect(saved.state).toEqual(state);
      expect(saved.revision).toMatch(/^[a-f0-9]{64}$/);

      await app.close();
      app = buildApp({ dataDir: temporary });
      expect((await app.inject({ url: '/api/roadmap', headers })).json()).toEqual(saved);

      const changed = { ...state, completedIds: [...state.completedIds, 'mod-art-1'] };
      const stale = await app.inject({
        method: 'PUT',
        url: '/api/roadmap',
        headers,
        payload: { revision: null, state: changed },
      });
      expect(stale.statusCode).toBe(409);

      const responses = await Promise.all(
        ['mod-art-1', 'mod-art-2'].map(id =>
          app.inject({
            method: 'PUT',
            url: '/api/roadmap',
            headers,
            payload: { revision: saved.revision, state: { ...state, completedIds: [...state.completedIds, id] } },
          }),
        ),
      );
      expect(responses.map(value => value.statusCode).sort()).toEqual([200, 409]);

      const latest = (await app.inject({ url: '/api/roadmap', headers })).json();
      expect(JSON.parse(await readFile(path.join(temporary, 'roadmap-progress.json'), 'utf8'))).toEqual(latest);

      const retry = await app.inject({
        method: 'PUT',
        url: '/api/roadmap',
        headers,
        payload: { revision: saved.revision, state: latest.state },
      });
      expect(retry.statusCode).toBe(200);

      const matrix = toMatrix(latest.state);
      const put = (revision: string, state: object) => app.inject({
        method: 'PUT', url: '/api/roadmap', headers, payload: { revision, state },
      });
      const migrated = await put(latest.revision, matrix);
      expect(migrated.statusCode).toBe(200);
      const revision = migrated.json().revision;
      expect((await put(revision, state)).statusCode).toBe(409);
      expect((await put(revision, { ...matrix, items: [...matrix.items, matrix.items[0]] })).statusCode).toBe(400);
      expect((await put(revision, { ...matrix, items: [{ id: 'bad', quadrant: 'invalid' }] })).statusCode).toBe(400);
      expect((await app.inject({ url: '/api/roadmap', headers })).json()).toEqual(migrated.json());
    } finally {
      await app.close();
      await rm(temporary, { recursive: true, force: true });
    }
  });

  it('rejects duplicate IDs and never resets a damaged roadmap progress file', async () => {
    const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-roadmap-invalid-'));
    const app = buildApp({ dataDir: temporary });
    try {
      const response = await app.inject({
        method: 'PUT',
        url: '/api/roadmap',
        headers: { host: '127.0.0.1' },
        payload: { revision: null, state: { version: 1, completedIds: ['dup', 'dup'] } },
      });
      expect(response.statusCode).toBe(400);

      await writeFile(path.join(temporary, 'roadmap-progress.json'), 'damaged-roadmap-fixture');
      expect((await app.inject({ url: '/api/roadmap', headers: { host: '127.0.0.1' } })).statusCode).toBe(500);
      expect(await readFile(path.join(temporary, 'roadmap-progress.json'), 'utf8')).toBe('damaged-roadmap-fixture');
    } finally {
      await app.close();
      await rm(temporary, { recursive: true, force: true });
    }
  });
});

describe('TA learning roadmap content', () => {
  it('organizes work and off-work tracks with unique stable IDs', () => {
    expect(ROADMAP_PAGE_TITLE).toEqual({ 'zh-CN': '渡过烈火的贤人', 'ja-JP': '烈火を渡る賢者', 'en-US': 'The Sage Through Fire' });
    expect(ALL_TRACKS.map(track => track.title['zh-CN'])).toEqual(['工作内', '工作外']);
    expect(ALL_TRACKS.map(track => track.title['ja-JP'])).toEqual(['業務内', '業務外']);
    expect(ALL_TRACKS.map(track => track.title['en-US'])).toEqual(['At Work', 'Outside Work']);
    expect(WORK_TRACK.allocation?.reduce((sum, item) => sum + item.percent, 0)).toBe(100);
    expect(WORK_TRACK.modules).toHaveLength(6);
    expect(OFF_WORK_TRACK.modules).toHaveLength(5);
    expect(STARTUP_CHECKLIST).toHaveLength(5);
    expect(WORK_TRACK.modules.find(m => m.id === 'group-csharp')?.items).toHaveLength(8);
    expect(WORK_TRACK.modules.find(m => m.id === 'group-ai-eng')?.items).toHaveLength(4);

    const allIds = [
      ...WORK_TRACK.modules.flatMap(module => module.items.map(item => item.id)),
      ...OFF_WORK_TRACK.modules.flatMap(module => module.items.map(item => item.id)),
      ...STARTUP_CHECKLIST.map(item => item.id),
    ];
    const matrix = toMatrix(state);
    expect(matrix.items).toHaveLength(37);
    expect(matrix.items.map(item => item.id).sort()).toEqual(allIds.sort());
    expect(matrix.completedIds).toEqual(state.completedIds);
    const edited = { ...matrix, items: matrix.items.slice(1) };
    expect(toMatrix(edited)).toEqual(edited);
    expect(new Set(allIds).size).toBe(allIds.length);
    for (const legacyId of ['mod-csharp-1', 'mod-csharp-6', 'mod-art-1', 'mod-art-7', 'mod-deep-1', 'mod-deep-5', 'start-p0-csharp']) {
      expect(allIds).toContain(legacyId);
    }
  });
});

import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import fastifyStatic from '@fastify/static';
import { buildApp } from '../src/server/app.ts';

const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-schedule-sync-'));
const app = buildApp({ dataDir: temporary });
const state = { version: 2, activeWeek: '2026-11-16', events: [{ id: 'remote-stable', day: 0, start: 600, end: 630, category: 'jp', title: '服务器安排', notes: '' }], legacyWeeks: {}, view: { filter: 'all', showRoutines: false, foldRoutines: false } };
let browser;
try {
  await app.register(fastifyStatic, { root: path.resolve('dist') });
  await app.inject({ method: 'PUT', url: '/api/schedule', headers: { host: '127.0.0.1' }, payload: { revision: null, state } });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
  async function device() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(() => localStorage.setItem('weekly-rhythm-planner-v1', JSON.stringify({ broken: 'stale local data must not replace server data' })));
    await context.route('**/api/bootstrap', async route => { const response = await route.fetch(); const value = await response.json(); value.deployment = 'web'; await route.fulfill({ json: value }); });
    const page = await context.newPage(); page.setDefaultTimeout(7000);
    await page.goto(origin + '/#schedule');
    await page.locator('#week-mode').click();
    await page.getByText('已保存到服务器', { exact: true }).waitFor();
    return { context, page };
  }
  const one = await device(), two = await device();
  async function add(page, title) {
    await page.locator('#new-goal').click();
    await page.locator('#goal-title').fill(title);
    await page.locator('#goal-form .primary').click();
  }
  await add(one.page, '设备一的更新'); await one.page.getByText('已保存到服务器', { exact: true }).waitFor();
  const canonical = await (await fetch(origin + '/api/schedule')).json();
  assert.deepEqual(canonical.state.events, state.events);
  assert.ok(Object.values(canonical.state.weeklyPlans).flat().some(item => item.title === '设备一的更新'));
  await add(two.page, '旧设备的改动');
  await two.page.locator('#storage-notice').filter({ hasText: '其他设备已更新' }).waitFor();
  const afterConflict = await (await fetch(origin + '/api/schedule')).json();
  assert.equal(afterConflict.revision, canonical.revision);
  assert.ok(await two.page.evaluate(() => localStorage.getItem('weekly-rhythm-planner-unsynced-v1').includes('旧设备的改动')));
  await two.page.reload(); await two.page.getByText('已保存到服务器', { exact: true }).waitFor();
  await two.page.locator('#week-mode').click();
  assert.ok(await two.page.locator('.goal-name').filter({ hasText: '设备一的更新' }).count());
  assert.equal(await two.page.locator('.goal-name').filter({ hasText: '旧设备的改动' }).count(), 0);
  console.log('PASS remote authority, cross-device save/reload, stale-write rejection and local recovery copy');
  await one.page.locator('#daily-mode').click();
  await one.context.setOffline(true);
  await one.page.locator('#quick-title').fill('离线添加待办');
  await one.page.locator('#quick-submit').click();
  await one.page.locator('#storage-notice').filter({ hasText: '联网后会重试' }).waitFor();
  await one.context.setOffline(false);
  await one.page.getByText('已保存到服务器', { exact: true }).waitFor();
  await two.page.reload();
  await two.page.locator('.task-name').filter({ hasText: '离线添加待办' }).waitFor();
  await two.page.locator('.task-line input').click();
  await two.page.getByText('已保存到服务器', { exact: true }).waitFor();
  await one.page.reload();
  await one.page.locator('#done-list .task-name').filter({ hasText: '离线添加待办' }).waitFor();
  console.log('PASS offline daily retry and cross-device completion');
  await one.page.locator('#pick-goal summary').click();
  await one.page.locator('.choice').click();
  await one.page.locator('#task-list input').click();
  await one.page.getByText('已保存到服务器', { exact: true }).waitFor();
  const saved = await (await fetch(origin + '/api/schedule')).json();
  assert.equal(Object.values(saved.state.weeklyPlans).flat()[0].current, 1);
  await two.page.reload();
  await two.page.locator('#week-mode').click();
  assert.equal(await two.page.locator('.goal-count').innerText(), '1 / 3 次');
  console.log('PASS linked daily completion updates weekly progress across devices');
  await one.context.close(); await two.context.close();
} finally { await browser?.close(); await app.close(); await rm(temporary, { recursive: true, force: true }); }

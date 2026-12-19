import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import fastifyStatic from '@fastify/static';
import { buildApp } from '../src/server/app.ts';

// Compare standalone weekly progress with the native calendar
// using identical artificial plans. No user data is read.
const dataDir = await mkdtemp(path.join(tmpdir(), 'nihongo-schedule-parity-'));
const app = buildApp({ dataDir, deployment: { mode: 'local', host: '127.0.0.1' } });
const source = await readFile('weekly-plan.html', 'utf8');
const key = 'weekly-rhythm-planner-v1';
const fixture = { version: 2, activeWeek: '2026-11-16', events: [
  { id: 'a', day: 0, start: 520, end: 540, category: 'japanese', title: '时间坐标 A', notes: '' },
  { id: 'b', day: 0, start: 600, end: 620, category: 'jp', title: '时间坐标 B', notes: '' },
], view: { filter: 'all', showRoutines: false, foldRoutines: false } };
let browser;
const errors = [];
async function context(viewport) {
  const result = await browser.newContext({ viewport });
  await result.addInitScript(({ key, fixture }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(fixture));
  }, { key, fixture });
  return result;
}
async function pageFor(context, url) {
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  await page.goto(url);
  await page.locator('#week-mode').click();
  return page;
}
try {
  app.get('/standalone', (_, reply) => reply.type('text/html').send(source));
  await app.register(fastifyStatic, { root: path.resolve('dist') });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const origin = 'http://127.0.0.1:' + app.server.address().port;
  browser = await chromium.launch({ headless: true });
  for (const width of [390, 1440]) {
    const profiles = await context({ width, height: 844 });
    const standalone = await pageFor(profiles, origin + '/standalone');
    await standalone.click('#new-goal');
    await standalone.fill('#goal-title', '日语语法');
    await standalone.fill('#goal-target', '20');
    await standalone.click('#goal-form .primary');
    const native = await pageFor(profiles, origin + '/#schedule');
    for (const page of [native, standalone]) {
      assert.equal(await page.locator('.circle').count(), 20);
      await page.locator('.circle').first().click();
      assert.equal(await page.locator('.goal-count').innerText(), '1 / 20 次');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      assert.deepEqual(saved.events, fixture.events);
    }
    await profiles.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS standalone and embedded weekly progress on desktop and mobile');
} finally {
  await browser?.close();
  await app.close();
  await rm(dataDir, { recursive: true, force: true });
}

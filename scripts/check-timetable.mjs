import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, webkit, expect } from '@playwright/test';
import fastifyStatic from '@fastify/static';
import { buildApp } from '../src/server/app.ts';

const dataDir = await mkdtemp(path.join(tmpdir(), 'timetable-check-'));
const app = buildApp({ dataDir });
const errors = [];
const legacy = { version: 4, activeWeek: '2026-12-21', dailyPlans: {}, weeklyPlans: {},
  events: [{ id: 'old', day: 1, start: 480, end: 540, title: '旧记录', category: 'jp', notes: '' }],
  view: { filter: 'all', showRoutines: false } };
let browser;
try {
  await app.register(fastifyStatic, { root: path.resolve('dist') });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const origin = 'http://127.0.0.1:' + app.server.address().port;
  for (const mobile of [false, true]) {
    browser = await (mobile ? webkit : chromium).launch();
    const page = await browser.newPage({ viewport: mobile ? { width: 320, height: 640 } : { width: 1440, height: 930 } });
    page.setDefaultTimeout(3500);
    page.on('pageerror', error => errors.push(error.stack));
    page.on('dialog', dialog => dialog.accept());

    if (mobile) {
      await page.addInitScript(value => {
        const key = 'weekly-rhythm-planner-v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
      }, legacy);
    } else {
      await page.request.put(origin + '/api/schedule', { data: { revision: null, state: legacy } });
      await page.route('**/api/bootstrap', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...await response.json(), deployment: 'web' } });
      });
    }
    const ui = selector => page.locator(selector);
    await page.goto(origin + '/#schedule');
    await ui('#timetable-mode').click();
    await expect(ui('.day-list')).toHaveCount(7);
    await expect(ui('.day-list .event')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/timetable-' + (mobile ? 'mobile' : 'desktop') + '.png' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (mobile) {
      await ui('.day-add').first().click();
    } else {
      await ui('.day-list').first().click({ position: { x: 30, y: 1080 } });
      await expect(ui('#event-start')).toHaveValue('09:00');
    }
    await ui('#event-title').fill('晨读');
    await ui('#event-start').fill('08:13');
    await ui('#event-end').fill('08:42');
    await ui('#copy-details summary').click();
    await ui('[name=copyDay]').nth(2).check();
    await ui('#event-form [type=submit]').click();
    const cards = ui('.day-list .event');
    await expect(cards).toHaveCount(2);
    await expect(ui('.summary-heading strong')).toHaveText('58 分钟');
    await cards.first().click();
    await ui('#event-end').fill('08:43');
    await ui('#event-form [type=submit]').click();
    await expect(ui('.summary-heading strong')).toHaveText('59 分钟');
    await cards.first().click();
    await ui('#delete-event').click();
    await expect(cards).toHaveCount(1);
    await ui('#undo-btn').click();
    await expect(cards).toHaveCount(2);
    if (!mobile) {
      await cards.first().hover();
      const box = await cards.first().boundingBox();
      await page.mouse.down();
      await expect(ui('#drag-label')).toBeVisible();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 22);
      await page.mouse.up();
      await expect(cards.first()).toHaveAttribute('aria-label', '编辑 周一 08:24至08:54 晨读');
      await page.keyboard.press('Control+z');
      await expect(cards.first()).toHaveAttribute('aria-label', '编辑 周一 08:13至08:43 晨读');
    }
    await ui('#week-mode').click();
    await expect(ui('#board')).toHaveCount(0);
    await ui('#timetable-mode').click();
    if (!mobile) {
      await expect(ui('#save-status')).toContainText('已保存到服务器');
      const { state: saved, revision } = await (await page.request.get(origin + '/api/schedule')).json();
      assert.deepEqual(saved.events, legacy.events);
      assert.equal(saved.timetable.events.length, 2);
      const downgrade = await page.request.put(origin + '/api/schedule', { data: {
        revision, state: legacy
      } });
      assert.equal(downgrade.status(), 409);
    }
    await page.reload();
    await expect(cards.first()).toHaveAttribute('aria-label', '编辑 周一 08:13至08:43 晨读');
    await expect(cards).toHaveCount(2);
    await ui('#import-file').setInputFiles({
      name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)),
    });
    await expect(page.getByText('备份已导入', { exact: true })).toBeVisible();
    await expect(cards).toHaveCount(2);
    assert.deepEqual(errors, []);
    console.log('PASS timetable', mobile ? 'WebKit local' : 'Chromium server');
    await browser.close();
  }
} finally {
  if (errors.length) console.error(errors);
  await browser?.close();
  await app.close();
  await rm(dataDir, { recursive: true, force: true });
}

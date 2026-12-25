import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, webkit, expect } from '@playwright/test';
import fastifyStatic from '@fastify/static';
import { buildApp } from '../src/server/app.ts';

const dataDir = await mkdtemp(path.join(tmpdir(), 'matrix-check-'));
const app = buildApp({ dataDir });
const errors = [];
const legacy = { version: 1, completedIds: ['start-p0-csharp', 'mod-art-1'] };
let browser;
try {
  await app.register(fastifyStatic, { root: path.resolve('dist') });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const origin = 'http://127.0.0.1:' + app.server.address().port;
  for (const mobile of [false, true]) {
    browser = await (mobile ? webkit : chromium).launch();
    const page = await browser.newPage({ viewport: mobile ? { width: 320, height: 640 } : { width: 1440, height: 930 } });
    page.setDefaultTimeout(3500);
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    if (mobile) {
      await page.addInitScript(value => {
        const key = 'ta-roadmap-progress-v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
      }, legacy);
    } else {
      await page.request.put(origin + '/api/roadmap', { data: { revision: null, state: legacy } });
      await page.route('**/api/bootstrap', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...await response.json(), deployment: 'web' } });
      });
    }
    const ui = selector => page.locator(selector);
    await page.goto(origin + '/#schedule');
    await expect(ui('#plan-switch button')).toHaveText(['每日清单', '每周计划', '四象限', '每周安排']);
    await ui('#week-mode').click();
    await ui('#matrix-mode').click();
    await expect(ui('.mx-count')).toHaveText('已完成 2 / 37');
    await expect(ui('.mx-panel')).toHaveCount(4);
    await expect(ui('#daily-columns')).toBeHidden();
    await expect(ui('.mx-do input:checked')).toHaveCount(1);
    await page.screenshot({path:'test-results/matrix-' + (mobile ? 'mobile' : 'desktop') + '.png'});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await ui('.mx-do .mx-entry').first().click();
    await ui('.matrix [name=title]').fill('复习单词');
    await ui('.matrix [name=category]').fill('日语');
    await ui('.matrix [name=notes]').fill('复习第十课');
    await ui('.matrix [name=quadrant]').selectOption('delegate');
    await ui('.mx-save').click();
    await ui('.mx-delegate input').click();
    await expect(ui('.mx-count')).toHaveText('已完成 3 / 37');
    const saved = ui('.matrix [role=status]');
    await expect(saved).toHaveText(mobile ? '已保存在本机' : '已同步服务器');
    await page.reload();
    await ui('.mx-delegate .mx-entry').click();
    await expect(ui('.matrix [name=notes]')).toHaveValue('复习第十课');
    await ui('.matrix dialog header button').click();
    await ui('.mx-plan header button').click();
    await expect(ui('.matrix [name=title]')).toHaveValue('');
    await ui('.matrix [name=title]').fill('新任务');
    await ui('.mx-save').click();
    await ui('.matrix input[type=search]').fill('新任务');
    await ui('.mx-plan .mx-entry').click();
    await ui('.mx-delete').click();
    await expect(ui('.mx-count')).toHaveText('已完成 3 / 37');
    await expect(saved).toHaveText(mobile ? '已保存在本机' : '已同步服务器');
    await ui('#week-mode').click();
    await expect(ui('#weekly-heading')).toBeVisible();
    await page.goto(origin + '/#roadmap');
    await expect(ui('.mx-delegate input')).toBeChecked();
    if (!mobile) {
      await page.context().setOffline(true);
      await ui('.mx-delegate input').click();
      const warning = ui('.matrix [role=alert]');
      await expect(warning).toContainText('保存失败');
      await ui('#week-mode').click();
      await page.context().setOffline(false);
      await ui('#matrix-mode').click();
      await expect(warning).toContainText('保存失败');
      await expect(ui('.mx-delegate input')).not.toBeChecked();
      await warning.getByText('重试').click();
      await expect(saved).toHaveText('已同步服务器');
      const url = origin + '/api/roadmap';
      const doc = await (await page.request.get(url)).json();
      assert.equal(doc.state.completedIds.length, 2);
      const other = await page.request.put(url, { data: {
        revision: doc.revision, state: { ...doc.state, completedIds: [] },
      } });
      assert.equal(other.status(), 200);
      await ui('.mx-delegate input').click();
      await expect(warning).toContainText('进度冲突');
      assert.deepEqual(await (await page.request.get(url)).json(), await other.json());
      await page.reload();
      await expect(ui('.mx-count')).toHaveText('已完成 0 / 37');
    }
    assert.deepEqual(errors, []);
    console.log('PASS matrix migration, edit, move, completion, add, delete and deep link', mobile ? 'WebKit local' : 'Chromium server');
    await browser.close();
  }
} finally {
  await browser?.close();
  await app.close();
  await rm(dataDir, { recursive: true, force: true });
}

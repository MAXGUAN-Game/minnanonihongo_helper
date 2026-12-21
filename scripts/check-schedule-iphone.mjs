import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { webkit, expect } from '@playwright/test';
import fastifyStatic from '@fastify/static';
import { buildApp } from '../src/server/app.ts';

const dataDir = await mkdtemp(path.join(tmpdir(), 'daily-plan-check-'));
const app = buildApp({ dataDir });
const errors = [];
let browser;
try {
  await app.register(fastifyStatic, { root: path.resolve('dist') });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const origin = 'http://127.0.0.1:' + app.server.address().port;
  browser = await webkit.launch();
  for (const [width, height] of [[320,568], [375,667], [390,844], [430,932]]) {
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: true, hasTouch: true, locale: 'zh-CN'
    });
    page.setDefaultTimeout(4000);
    page.on('pageerror', error => errors.push(error.message));
    const checkWidth = async selector => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
      for (const element of await page.locator(selector).all()) {
        assert.ok(await element.evaluate(node => {
          const rect = node.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth && node.scrollWidth <= node.clientWidth + 1;
        }), width + ' ' + selector);
      }
    };
    await page.goto(origin + '/#schedule');
    await page.tap('#week-mode');
    await page.tap('#new-goal');
    await page.tap('#edit-categories');
    await page.tap('#add-category');
    await checkWidth('#category-dialog, #category-dialog .form-body');
    await expect(page.locator('#category-form .primary')).toBeInViewport({ ratio: 1 });
    await page.tap('#cancel-category');
    await checkWidth('#goal-dialog, #goal-dialog .form-body');
    await page.fill('#goal-title', 'LongTitle'.repeat(8));
    await page.fill('#goal-target', '12');
    await page.fill('#goal-minutes', '45');
    await page.tap('#goal-form .primary');
    await checkWidth('#weekly-controls, #copy-next-week, .rank, .goal-progress, .time-cell');
    await page.locator('.circle').first().tap();
    await expect(page.locator('.goal-count')).toHaveText('1 / 12 次');
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const total = await page.locator('.stat-total').boundingBox();
    const navigation = await page.locator('.sidebar nav').boundingBox();
    assert.ok(total.y + total.height <= navigation.y);
    await page.tap('#daily-mode');
    await expect(page.locator('#goal-panel')).toBeHidden();
    await page.tap('#expand-week');
    await checkWidth('#goal-panel, .rank');
    await page.tap('#collapse-week');
    await page.tap('#pick-goal summary');
    await page.tap('.choice');
    await expect(page.locator('.task-line')).toHaveCount(1);
    await checkWidth('.task-line, .date-strip, #quick-add, .choice');
    await page.tap('#daily-details');
    await checkWidth('#task-dialog, #task-dialog .form-body, #task-dialog .row');
    await expect(page.locator('#task-form .primary')).toBeInViewport({ ratio: 1 });
    await page.close();
    console.log('PASS WebKit portrait', width, height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await app.close();
  await rm(dataDir, { recursive: true, force: true });
}

import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, expect } from '@playwright/test';
import fastifyStatic from '@fastify/static';
import { buildApp } from '../src/server/app.ts';

// Fresh browser profiles and a temporary database only. Never use learning data.
const temporary = await mkdtemp(path.join(tmpdir(), 'nihongo-schedule-'));
const app = buildApp({ dataDir: temporary });
const key = 'weekly-rhythm-planner-v1';
let browser;
try {
  await app.register(fastifyStatic, { root: path.resolve('dist') });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, acceptDownloads: true });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => { errors.push(error.message); console.error('BROWSER ERROR', error.message); });
  page.on('dialog', dialog => dialog.accept());
  await page.goto(origin);
  await page.getByRole('button', { name: '日程表', exact: true }).click();
  assert.equal(new URL(page.url()).hash, '#schedule');
  const frame = page.locator('.schedule-native');
  await frame.locator('#week-mode').click();
  const ui = selector => frame.locator(selector);
  await expect(ui('#copy-next-week')).toBeDisabled();
  const checked = ui('.circle[aria-pressed=true]');
  await ui('#new-goal').click();
  await ui('#goal-category').selectOption('drawing_art');
  await ui('#edit-categories').click();
  const drawing = ui('[data-key="drawing_art"]');
  await drawing.locator('.category-name').fill('手绘');
  await drawing.locator('.category-color').fill('#123456');
  await ui('[data-key="jp"] button').click();
  await ui('#category-form .primary').click();
  await ui('#goal-minutes').fill('45');
  await ui('#goal-title').fill('透视练习');
  await ui('#goal-target').fill('5');
  await ui('#goal-current').fill('6');
  await ui('#goal-form .primary').click();
  await expect(ui('#goal-error')).toBeVisible();
  await ui('#goal-current').fill('4');
  await ui('#goal-form .primary').click();
  await expect(ui('.circle')).toHaveCount(5);
  await expect(checked).toHaveCount(4);
  await expect(ui('#goal-list .task-badge')).toHaveText('手绘');
  await expect(ui('#goal-list .task-badge')).toHaveCSS('border-left-color','rgb(18, 52, 86)');
  await expect(ui('.rank')).toHaveAttribute('data-tier','diamond');
  await expect(ui('.goal-time')).toHaveText('3小时 / 3小时45分钟');
  await expect(ui('.stat-total')).toContainText('3小时 / 3小时45分钟');
  await expect(ui('.goal-name')).toHaveText('透视练习');
  const circle = await checked.first().boundingBox();
  const icon = await checked.first().locator('svg').boundingBox();
  for (const [axis, size] of [['x', 'width'], ['y', 'height']]) {
    assert.ok(Math.abs(circle[axis] + circle[size]/2 - icon[axis] - icon[size]/2) < 0.5);
  }
  await expect(checked.first()).toHaveCSS('border-radius', '50%');
  await ui('.circle').last().click();
  await expect(ui('#done-goals-label')).toHaveText('已完成 · 1');
  await expect(ui('#goal-list .goal-row')).toHaveCount(0);
  await expect(ui('#done-goals .goal-count')).toHaveText('5 / 5 次');
  await ui('#done-goals-label').click();
  await expect(ui('#done-goals .goal-row')).toBeHidden();
  await expect(ui('.stat-total')).toBeVisible();
  await ui('#done-goals-label').click();
  await expect(ui('.rank')).toHaveAttribute('data-tier','prismatic');
  await expect(ui('.goal-name')).toHaveCSS('color', 'rgb(121, 126, 131)');
  await expect(ui('.goal-name')).toHaveCSS('text-decoration-line', 'line-through');
  await checked.first().click();
  await expect(checked).toHaveCount(4);
  await expect(ui('#done-goals')).toBeHidden();
  await expect(ui('.goal-name')).toHaveCSS('text-decoration-line', 'none');
  await ui('#next-week').click();
  await expect(ui('.goal-row')).toHaveCount(0);
  await ui('#prev-week').click();
  await ui('.goal-edit').click();
  await expect(ui('#goal-category option[value="jp"]')).toHaveCount(0);
  await ui('#edit-categories').click();
  await ui('[data-key="jp"] button').click();
  await ui('#add-category').click();
  await ui('.category-name').last().fill('手绘');
  await ui('#category-form .primary').click();
  await expect(ui('#category-error')).toBeVisible();
  await ui('.category-name').last().fill('速写');
  await ui('#category-form .primary').click();
  await ui('#goal-target').fill('24');
  await ui('#goal-form .primary').click();
  await page.reload();
  await expect(ui('#goal-panel')).toBeHidden();
  await ui('#pick-goal summary').click();
  await ui('.choice').click();
  await expect(ui('.choice')).toBeDisabled();
  await expect(ui('.task-line .task-badge')).toHaveText('速写');
  await expect(ui('.choice-title')).toHaveText('透视练习4 / 24 次');
  const taskTitle = ui('.task-line input + .task-badge + .task-name');
  await expect(taskTitle).toHaveText('透视练习');
  await taskTitle.click();
  await expect(ui('#task-notes')).toHaveValue('');
  await ui('#task-notes').fill('每次 45 分钟');
  await ui('#task-form .primary').click();
  await expect(taskTitle).toHaveText('透视练习');
  await taskTitle.click();
  await expect(ui('#task-notes')).toHaveValue('每次 45 分钟');
  await ui('#task-notes').fill('练习两点透视');
  await ui('#task-form .primary').click();
  await expect(taskTitle).toContainText('练习两点透视');
  await ui('#expand-week').click();
  await expect(ui('#goal-panel')).toBeVisible();
  await expect(ui('#goal-list .task-badge')).toHaveText('速写');
  await ui('#collapse-week').click();
  await expect(ui('#goal-panel')).toBeHidden();
  await expect(ui('.circle')).toHaveCount(24);
  await expect(checked).toHaveCount(4);
  await ui('#week-mode').click();
  await ui('.goal-name').click();
  await expect(ui('#goal-category option:checked')).toHaveText('速写');
  await expect(ui('#goal-category option[value="drawing_art"]')).toHaveText('手绘');
  await expect(ui('#goal-minutes')).toHaveValue('45');
  await expect(ui('#goal-category option[value="jp"]')).toHaveCount(1);
  await ui('#delete-goal').click();
  await expect(ui('.goal-row')).toHaveCount(0);
  await ui('#daily-undo').click();
  await expect(checked).toHaveCount(4);
  const [download] = await Promise.all([page.waitForEvent('download'), ui('#export-btn').click()]);
  await ui('.circle').last().click();
  await expect(checked).toHaveCount(5);
  await ui('#import-file').setInputFiles(await download.path());
  await expect(checked).toHaveCount(4);
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  assert.equal(stored.version, 4);
  await ui('#new-goal').click();
  await ui('#goal-category').selectOption({ label: '速写' });
  await ui('#goal-title').fill('构图');
  await ui('#goal-target').fill('4');
  await ui('#goal-current').fill('3');
  await ui('#goal-minutes').fill('20');
  await ui('#goal-form .primary').click();
  const cards = ui('.rank');
  await expect(cards.first()).toHaveAttribute('data-tier', 'iron');
  await expect(cards.last()).toHaveAttribute('data-tier', 'diamond');
  await expect(ui('.medal')).toHaveText(['黑铁', '钻石']);
  await expect(ui('.medal').last()).toHaveAttribute('title', '事项进度 3 / 4 次');
  await expect(ui('#week-stats')).toHaveCount(0);
  await expect(ui('.rank .goal-name')).toHaveCount(2);
  await expect(ui('.rank .goal-progress')).toHaveCount(2);
  await expect(ui('.rank .goal-time')).toHaveCount(2);
  await expect(ui('.rank .task-badge')).toHaveCount(0);
  await expect(ui('.rank .category-total')).toHaveText('本类合计 4小时 / 19小时20分钟');
  assert.notEqual(await ui('.rank').first().evaluate(node => getComputedStyle(node).backgroundImage), 'none');
  await expect(ui('.stat-total')).toContainText('4小时 / 19小时20分钟');
  await ui('#goal-list .goal-edit').first().click();
  await ui('#goal-current').fill('24');
  await ui('#goal-form .primary').click();
  await expect(ui('#goal-list .goal-name')).toContainText('构图');
  await expect(ui('#done-goals .goal-name')).toContainText('透视练习');
  await ui('#done-goals .circle').first().click();
  await expect(cards.first()).toContainText('透视练习');
  await ui('#daily-undo').click();
  await ui('#daily-undo').click();
  await cards.last().locator('.circle').last().click();
  await expect(cards.last()).toHaveAttribute('data-tier', 'prismatic');
  await expect(cards.first()).toHaveAttribute('data-tier', 'iron');
  await expect(ui('.category-total')).toHaveText('本类合计 4小时20分钟 / 19小时20分钟');
  const copy = ui('#copy-next-week');
  await copy.click();
  await ui('#next-week').click();
  await expect(ui('.goal-count')).toHaveText(['0 / 24 次', '0 / 4 次']);
  await expect(ui('.stat-total')).toContainText('0分钟 / 19小时20分钟');
  await ui('#daily-undo').click();
  await expect(ui('.goal-count')).toHaveText(['4 / 24 次', '4 / 4 次']);
  await ui('#next-week').click();
  await expect(cards).toHaveCount(0);
  await ui('#prev-week').click();
  await copy.click();
  await ui('#next-week').click();
  await ui('.circle').first().click();
  await ui('#prev-week').click();
  await copy.click();
  await expect(ui('#toast')).toContainText('下周已有全部事项');
  await ui('#next-week').click();
  await expect(ui('.goal-count')).toHaveText(['1 / 24 次', '0 / 4 次']);
  await ui('#prev-week').click();
  await ui('#daily-mode').click();
  await ui('#expand-week').click();
  await expect(copy).toBeHidden();
  await expect(ui('.medal')).toHaveText(['黑铁', '棱彩']);
  await ui('#done-goals-label').click();
  await expect(ui('#done-goals .goal-row')).toBeHidden();
  await expect(ui('#goal-list .goal-row')).toBeVisible();
  // Old schedules can already contain two completed days but only one manual check.
  const monday = '2026-12-21';
  const goal = { id: 'words', category: 'jp', title: '单词', current: 1, target: 3, minutes: 15 };
  const task = { sourceId: goal.id, title: '单词', done: true, starred: false, notes: '' };
  const fixture = {
    version: 4, activeWeek: monday, events: [], view: { filter: 'all', showRoutines: false },
    weeklyPlans: { [monday]: [goal], '2026-12-28': [{ ...goal, current: 0 }] },
    dailyPlans: {
      [monday]: [
        { ...task, id: 'mon' },
        { ...task, id: 'independent', sourceId: undefined },
      ],
      '2026-12-22': [{ ...task, id: 'tue', title: '复习单词' }],
      '2026-12-23': [{ ...task, id: 'wed', done: false }],
    },
  };
  await page.clock.setFixedTime(new Date('2026-12-23T12:00:00'));
  await page.evaluate(([name, value]) => localStorage.setItem(name, JSON.stringify(value)), [key, fixture]);
  await page.reload();
  await ui('#expand-week').click();
  await expect(ui('.goal-count')).toHaveText('2 / 3 次');
  await expect(ui('.goal-time')).toHaveText('30分钟 / 45分钟');
  await ui('#task-list input').click();
  await expect(ui('#done-goals .goal-count')).toHaveText('3 / 3 次');
  await page.reload();
  await ui('#expand-week').click();
  await expect(checked).toHaveCount(3);
  await ui('#done-list input').click();
  await expect(checked).toHaveCount(2);
  await checked.first().click();
  await expect(checked).toHaveCount(2);
  await ui('.circle').last().click();
  await ui('#task-list input').click();
  await expect(checked).toHaveCount(3);
  await page.reload();
  await ui('#expand-week').click();
  await ui('#done-list input').click();
  await expect(checked).toHaveCount(3);
  await checked.first().click();
  await expect(checked).toHaveCount(2);
  await ui('#previous-day').click();
  await ui('#done-list .task-name').click();
  await ui('#delete-task').click();
  await expect(checked).toHaveCount(1);
  await ui('#daily-undo').click();
  await expect(checked).toHaveCount(2);
  await ui('#week-mode').click();
  await expect(ui('.stat-total')).toContainText('2 / 3 次');
  await ui('#next-week').click();
  await expect(checked).toHaveCount(0);
  // A Sunday task can still point to the previous week's goal after moving to Monday.
  const previous = '2026-12-14';
  const grammar = { id: 'new', category: 'jp', title: '语法学习', current: 2, target: 5 };
  const old = { ...grammar, id: 'old', current: 1 };
  const lesson = { ...task, title: grammar.title, category: grammar.category, sourceId: grammar.id };
  const week = {
    ...fixture,
    weeklyPlans: { [previous]: [old], [monday]: [grammar] },
    dailyPlans: {
      [monday]: [{ ...lesson, id: 'mon', sourceId: old.id }],
      '2026-12-22': [{ ...lesson, id: 'tue' }],
      '2026-12-24': [{ ...lesson, id: 'thu' }],
      '2026-12-25': [{ ...lesson, id: 'fri', done: false }],
    },
  };
  async function loadWeek(value, date = monday) {
    await page.evaluate(([name, data]) => localStorage.setItem(name, JSON.stringify(data)), [key, value]);
    await page.reload();
    await ui('#daily-date').fill(date);
    await ui('#expand-week').click();
  }
  await loadWeek(week);
  await expect(ui('.goal-count')).toHaveText('3 / 5 次');
  await ui('#done-list input').click();
  await expect(ui('.goal-count')).toHaveText('2 / 5 次');
  await ui('#daily-undo').click();
  await expect(ui('.goal-count')).toHaveText('3 / 5 次');
  await page.reload();
  await ui('#week-mode').click();
  await expect(ui('.goal-count')).toHaveText('3 / 5 次');
  await ui('#prev-week').click();
  await expect(ui('.goal-count')).toHaveText('1 / 5 次');

  const sunday = '2026-12-20';
  const pending = { ...lesson, id: 'sun', sourceId: old.id, done: false };
  for (const copyLater of [false, true]) {
    const weeklyPlans = { [previous]: [old] };
    if (!copyLater) weeklyPlans[monday] = [{ ...grammar, current: 0 }];
    await loadWeek({ ...week, weeklyPlans, dailyPlans: { [sunday]: [pending] } }, sunday);
    await ui('#task-list .task-name').click();
    await ui('#move-task').click();
    if (copyLater) {
      await ui('#week-mode').click();
      await ui('#copy-next-week').click();
      await ui('#daily-mode').click();
    }
    await ui('#next-day').click();
    await ui('#task-list input').click();
    await ui('#week-mode').click();
    await expect(ui('.goal-count')).toHaveText('1 / 5 次');
  }
  await loadWeek({ ...week, weeklyPlans: { [previous]: [old], [monday]: [grammar, { ...grammar, id: 'duplicate', current: 0 }] } });
  await expect(ui('.goal-count')).toHaveText(['2 / 5 次', '0 / 5 次']);
  await loadWeek({ ...week, dailyPlans: { ...week.dailyPlans, [monday]: [...week.dailyPlans[monday], { ...lesson, id: 'existing' }] } });
  await expect(ui('.goal-count')).toHaveText('3 / 5 次');
  console.log('PASS cross-week history, undo, move before/after copy, duplicate names and same-day collisions');
  assert.deepEqual(errors, []);
  console.log('PASS weekly progress, validation, completion, weeks, editing, undo and backups');
} finally {
  await browser?.close();
  await app.close();
  await rm(temporary, { recursive: true, force: true });
}

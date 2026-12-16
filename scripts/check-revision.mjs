import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import fastifyStatic from '@fastify/static';
import { buildApp } from '../src/server/app.ts';
import { lessons } from '../src/content/index.ts';
import { reviewCards } from '../src/content/review-uses.ts';
import { lookupVerb } from '../src/content/verbs.ts';
import { forms } from '../src/shared/verbs.ts';

const dataDir=await mkdtemp(path.join(tmpdir(),'revision-browser-'));
const offline=async()=>{throw Error('External services disabled');};
const app=buildApp({dataDir,aiFetch:offline,audioFetch:offline,voiceFetch:offline});
let browser;
try {
  await app.register(fastifyStatic,{root:path.resolve('dist')});
  const url=await app.listen({host:'127.0.0.1',port:0});
  await app.inject({method:'PATCH',url:'/api/settings',payload:{setupComplete:true}});
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if (r.url().endsWith('/api/localization')) errors.push(r.postData()?.slice(0,250));});
  page.setDefaultTimeout(6000);
  const button=name=>page.getByRole('button',{name,exact:true});
  const checkWidth=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url());
  await page.goto(url+'/#lessons');
  await button('专项练习').click();
  await button('动词变形').click();
  const select=page.locator('.verb-card select');
  await select.waitFor();
  const backup=async()=> (await app.inject('/api/backup')).json();
  const row=(await backup()).verbs.find(v=>v.status==='current');
  const verb=lookupVerb(row);
  async function fill(miss) {
    await select.selectOption(row.given);
    const fields=page.locator('.verb-grid input:not([readonly])');
    assert.equal(await fields.count(),verb.available.length-1);
    for(const input of await fields.all()) {
      const form=await input.getAttribute('aria-label');
      await input.fill(miss?'×':verb.kana[forms.indexOf(form)]);
    }
    await button('提交答案').click();
  }
  await fill(true);
  await page.locator('.verb-card[data-outcome=retry]').waitFor();
  await fill(false);
  await page.locator('.verb-card[data-outcome=pass]').waitFor();
  assert.equal((await backup()).mistakes.length,1);
  await button('复习').click();
  await button('错题集').click();
  await fill(true);
  await page.getByText('本题保留，下次再试').waitFor();
  await fill(false);
  await page.locator('.verb-card[data-outcome=pass]').waitFor();
  await page.locator('.study-navigation button').click();
  await page.waitForFunction(()=>document.querySelector('.verb-card select')?.value==='');
  await fill(false);
  await page.getByText('太棒了当前没有错题').waitFor();
  console.log('PASS Miss, correction, retry and first-try removal');
  await button('教材复习').click();
  await page.locator('#unit-50').waitFor({state:'attached'});
  assert.equal(await page.locator('.review-unit').count(),50);
  await button('全部展开').click();
  assert.equal(await page.locator('.review-row').count(),lessons.flatMap(reviewCards).flatMap(card=>card.uses).length);
  await button('全部收起').click();
  const search=page.locator('.review-tools input[type=search]');
  await search.fill('かもしれません');
  await page.locator('#unit-32 article').first().waitFor();
  await search.fill('');
  assert.equal(await page.locator('article').count(),0);
  await page.locator('.review-tools select').selectOption('35');
  await page.waitForFunction(()=>scrollY>500);
  const y=await page.evaluate(()=>scrollY);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('textbook-position-v1')).y>500);
  await page.reload();
  await page.locator('#unit-35 article').first().waitFor();
  await page.waitForFunction(y=>Math.abs(y-scrollY)<10,y);
  await search.fill('かもしれません');
  await page.waitForFunction(()=>scrollY===0);
  await search.fill('');
  await page.waitForFunction(y=>Math.abs(y-scrollY)<10,y);
  console.log('PASS Textbook, search, expand, jump and restore');
  for(const width of [1280,768,375,320]) {
    await page.setViewportSize({width,height:800});
    await page.reload();
    await page.locator('#unit-35 article').first().waitFor();
    await checkWidth();
    for(const locale of ['en-US','ja-JP','zh-CN']) {
      await page.locator('.topbar select').last().selectOption(locale);
      await checkWidth();
    }
    if(width<=900) {
      await button('专项练习').click();
      await button('动词变形').click();
      await select.waitFor();
      await checkWidth();
      await button('复习').click();
      await button('教材复习').click();
      await page.locator('#unit-35 article').first().waitFor();
    }
  }
  await button('沉浸模式').click();
  await page.locator('.topbar select').first().selectOption('mistakes');
  await page.locator('.mistakes-empty').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS Desktop, tablet, mobile, locales and immersive navigation');
} finally {
  await browser?.close();
  await app.close();
  await rm(dataDir,{recursive:true,force:true});
}

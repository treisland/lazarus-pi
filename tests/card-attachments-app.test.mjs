import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {_electron as electron} from 'playwright';
import {addEvidence, blankProject, card} from '../src/core.mjs';
import {boardControl, enterInvestigation} from './startup-helper.mjs';
import {inspectorTab} from './inspector-helper.mjs';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'lp-card-attachments-'));
const dir = path.join(temp, 'investigation');
await fs.mkdir(dir);
const project = blankProject('Card attachments');
const event = card('person', 100, 100);
event.title = 'Expedition departs';
event.text = 'The expedition departed with supplies and a documented itinerary. Its route was recorded in the expedition log, along with observations from the first leg of the journey.';
event.height = 620;
addEvidence(project, event, project.boards[0].id);
await fs.writeFile(path.join(dir, 'project.json'), JSON.stringify(project));
const env = {...process.env, TH_TEST_DIR: dir, TH_TEST_USERDATA: path.join(temp, 'profile')};
delete env.ELECTRON_RUN_AS_NODE;
const require = createRequire(import.meta.url);
const app = await electron.launch({executablePath: process.env.TH_PACKAGED_EXE||require('electron'), args: process.env.TH_PACKAGED_EXE?[]:['.'], env, cwd: process.cwd()});
const page = await app.firstWindow();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const cardNode = page.locator('[data-card="' + event.id + '"]');

async function dispatchDrop(target, values) {
 await target.evaluate((element, data) => {
  const transfer = new DataTransfer();
  for (const [key, value] of Object.entries(data)) {
   if (key === 'file') {
    const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
    transfer.items.add(new File([bytes], 'Expedition.png', {type: 'image/png'}));
   } else transfer.setData(key, value);
  }
  element.dispatchEvent(new DragEvent('drop', {bubbles: true, dataTransfer: transfer}));
 }, values);
}
async function save() {
 assert.equal(await page.evaluate(() => window.flushProject()), true);
 return JSON.parse(await fs.readFile(path.join(dir, 'project.json'), 'utf8'));
}

try {
 await enterInvestigation(page);
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=open]').click();
 await cardNode.waitFor();
 await page.route('https://i.ytimg.com/**', route => route.abort());
 await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({body:'<html></html>',contentType:'text/html'}));
 await app.evaluate(() => {
  const fetch = globalThis.fetch;
  globalThis.fetch = (url, options) => String(url).startsWith('https://www.youtube.com/oembed?') ?
   Promise.resolve(Response.json({title: 'Expedition film'})) : fetch(url, options);
 });
 const image = 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMQSdmCFTEMLQkAJntLAZDpB+cAAAAASUVORK5CYII=';
 await dispatchDrop(cardNode.locator('h3'), {file: image});
 await cardNode.locator('[data-media-attachment] img').waitFor();
 let saved = await save();
 const imageId = saved.evidence[0].mediaAttachments[0].id;
 assert.equal(saved.evidence[0].type, 'person');
 assert.equal(saved.evidence[0].sourceId, project.evidence[0].sourceId);
 assert.equal(saved.sources[0].fileName, 'Expedition.png');
 assert.match(saved.sources[0].asset, /^assets\/[-a-f0-9]+\.png$/);
 await dispatchDrop(cardNode.locator('h3'), {'text/uri-list': 'https://youtu.be/abcdefghijk?t=763'});
 await page.locator('#dialog-submit').click();
 await cardNode.getByText('Start at 12:43').waitFor();
 saved = await save();
 assert.equal(saved.evidence[0].mediaAttachments[0].startTime, 763);
 assert.equal(saved.sources[1].url.includes('763'), false);
 const videoId = saved.evidence[0].mediaAttachments[0].id;
 await dispatchDrop(cardNode.locator('[data-media-attachment="' + videoId + '"]'), {'text/uri-list': 'https://youtu.be/lmnopqrstuv?t=42'});
 await page.locator('[name=start]').selectOption('omit');
 await page.locator('#dialog-submit').click();
 await cardNode.getByText('From beginning').waitFor();
 saved = await save();
 assert.deepEqual(saved.evidence[0].mediaAttachments.map(a => a.id), [imageId]);
 assert.equal(saved.evidence[0].mediaAttachments[0].startTime, undefined);
 await page.locator('#undo').click();
 await cardNode.getByText('Start at 12:43').waitFor();
 saved = await save();
 assert.equal(saved.evidence[0].mediaAttachments[0].startTime, 763);
 assert.equal(saved.cards.length, 1);
 await cardNode.getByRole('button',{name:/Play .*Start at 12:43/}).click();
 await cardNode.locator('iframe').waitFor();
 await cardNode.evaluate(node => {
  const frame = node.querySelector('iframe');
  const preview = frame.parentElement;
  if (Math.abs(frame.clientWidth / frame.clientHeight - 16 / 9) > .04 ||
      frame.clientWidth > preview.clientWidth || frame.clientHeight > preview.clientHeight) {
   throw Error('The inline video player exceeds its preview or has the wrong aspect ratio.');
  }
  const height = node.style.height;
  node.style.height = '245px';
  const footer = node.querySelector('footer').getBoundingClientRect().top;
  for (const selector of ['.board-attachment-list', ':scope > p']) {
   if (node.querySelector(selector).getBoundingClientRect().bottom > footer + 1) {
    throw Error(selector + ' overlaps the footer of a short card.');
   }
  }
  node.style.height = height;
 });
 await cardNode.locator('h3').click();
 await inspectorTab(page, 'Details');
 const rename = await boardControl(page, '.card-attachment-settings button', 'dossier');
 assert(await rename.count()>0);
 await page.locator('.card-attachment-settings').getByRole('button',{name:'Replace…',exact:true}).first().click();
 await page.locator('#dialog-submit').click();
 await page.getByRole('dialog',{name:'Choose image',exact:true}).getByRole('button',{name:'Use Expedition.png as attachment'}).click();
 await page.getByRole('dialog',{name:'Choose image',exact:true}).waitFor({state:'hidden'});
 await page.locator('.card-attachment-settings').getByRole('button',{name:'Rename source…'}).first().click();
 await page.locator('#dialog-fields [name=title]').fill('Expedition departure photo');
 await page.locator('#dialog-submit').click();
 await page.locator('.card-attachment-settings').getByText('Expedition departure photo').waitFor();
 saved = await save();
 assert.equal(saved.sources[0].title, 'Expedition departure photo');
 assert.equal(saved.sources[0].fileName, 'Expedition.png');
 assert.equal(saved.evidence[0].title, 'Expedition departs');
 saved = await save();
 assert.equal(saved.sources.length, 2);
 assert.equal(saved.evidence[0].mediaAttachments[0].id, imageId);
 await dispatchDrop(page.locator('#viewport'), {'text/uri-list': 'https://youtu.be/lmnopqrstuv'});
 await page.locator('[data-card]').nth(1).waitFor();
 saved = await save();
 assert.equal(saved.cards.length, 2);
 assert.equal(saved.evidence[0].mediaAttachments.length, 1);
 assert.equal(saved.evidence[1].mediaAttachments, undefined);
 await cardNode.locator('h3').click();
 await inspectorTab(page,'Details');
 const choosePortrait = async () => {
  await (await boardControl(page,'[data-action=portrait]','dossier')).click();
  await page.getByRole('button',{name:'Use Expedition departure photo as portrait'}).click();
  await cardNode.locator('.entity-portrait').waitFor();
  assert.equal(await cardNode.locator('[data-media-attachment]').count(),0);
 };
 await choosePortrait();
 await dispatchDrop(cardNode.locator('h3'),{'text/uri-list':'https://youtu.be/lmnopqrstuv'});
 await cardNode.locator('[data-media-attachment]').waitFor();
 assert.equal(await cardNode.locator('.entity-portrait:visible').count(),0);
 await choosePortrait();
 assert.equal((await save()).evidence[0].mediaAttachments,undefined);
 assert.deepEqual(errors, []);
 console.log('PASS image and video drops, source rename, timestamps, replacement, and Undo');
} finally {
 await app.close();
}

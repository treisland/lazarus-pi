import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {_electron as electron} from 'playwright';
import {enterInvestigation} from './startup-helper.mjs';

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'research-panels-'));
const env = {...process.env, TH_TEST_USERDATA: root};
delete env.ELECTRON_RUN_AS_NODE;
const require = createRequire(import.meta.url);
const app = await electron.launch({
  executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
  args: process.env.TH_PACKAGED_EXE ? [] : ['.'], env, cwd: process.cwd(),
});
const page = await app.firstWindow();
page.setDefaultTimeout(10000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const board = page.locator('#viewport');
const dock = page.locator('#note-dock');
const watson = page.locator('#gumshoe-panel');
const editor = dock.locator('#notebook');
const composer = watson.locator('[name=gumshoe-question]');
const switcher = page.locator('#research-panel-switcher');
const focus = async locator => {
  await locator.waitFor();
  assert(await locator.evaluate(node => document.activeElement === node));
};
const resize = async width => {
  await app.evaluate(({BrowserWindow}, size) => {
    const window = BrowserWindow.getAllWindows()[0];
    window.unmaximize();
    window.setContentSize(size, 850);
  }, width);
  await page.waitForFunction(size => innerWidth === size, width);
};

try {
  await enterInvestigation(page);
  await resize(1400);
  await board.focus();
  await page.keyboard.press('Control+Shift+n');
  await focus(editor);
  await editor.fill('A private unfinished note.');
  await editor.evaluate(input => input.setSelectionRange(2, 11));
  await page.keyboard.press('Control+Shift+w');
  await focus(composer);
  await composer.fill('A question to finish later.');
  assert(await editor.isVisible());
  assert(await switcher.isHidden());
  const noteBounds = await dock.boundingBox();
  const watsonBounds = await watson.boundingBox();
  assert(noteBounds.x + noteBounds.width <= watsonBounds.x);
  await page.keyboard.press('Control+Shift+n');
  await focus(editor);
  assert.equal(await editor.inputValue(), 'A private unfinished note.');
  assert.deepEqual(await editor.evaluate(input => [input.selectionStart, input.selectionEnd]), [2, 11]);
  await page.keyboard.press('Escape');
  await focus(board);
  assert(await editor.isVisible());
  assert(await composer.isVisible());

  await resize(1050);
  await switcher.waitFor();
  const switcherBounds = await switcher.boundingBox();
  const zoomBounds = await board.locator('.zoom-controls').boundingBox();
  assert(switcherBounds.y + switcherBounds.height <= zoomBounds.y);
  assert(await composer.isHidden());
  assert(await editor.isVisible());
  const watsonButton = switcher.getByRole('button', {name: 'Watson'});
  const noteButton = switcher.getByRole('button', {name: 'Quick note'});
  await watsonButton.press('Enter');
  await focus(composer);
  assert(await editor.isHidden());
  assert.equal(await composer.inputValue(), 'A question to finish later.');
  const context = watson.locator('#gumshoe-context-popover');
  const contextButton = watson.locator('[data-open-context]');
  await contextButton.click();
  await context.waitFor();
  await page.keyboard.press('Escape');
  assert(await context.isHidden());
  await focus(contextButton);
  await contextButton.click();
  await context.waitFor();
  await page.keyboard.press('Control+Shift+n');
  assert(await context.isHidden());
  await focus(editor);
  await page.keyboard.press('Escape');
  await focus(board);
  assert(await editor.isHidden());
  assert(await composer.isHidden());
  await noteButton.click();
  await focus(editor);
  assert.equal(await editor.inputValue(), 'A private unfinished note.');
  assert.deepEqual(await editor.evaluate(input => [input.selectionStart, input.selectionEnd]), [2, 11]);
  await editor.press('End');
  await page.keyboard.press('Shift+Slash');
  assert.equal(await editor.inputValue(), 'A private unfinished note.?');
  await focus(editor);
  await page.keyboard.press('Escape');
  await focus(board);

  const toolbar = page.locator('#fit');
  await toolbar.focus();
  await focus(toolbar);
  await page.keyboard.press('Shift+Slash');
  const shortcuts = page.getByRole('dialog', {name: 'Keyboard shortcuts'});
  await shortcuts.waitFor();
  assert(await composer.isHidden());
  await page.keyboard.press('Escape');
  await focus(toolbar);
  await board.focus();

  await page.keyboard.press('Control+Shift+w');
  await focus(composer);
  assert.equal(await composer.inputValue(), 'A question to finish later.');
  await page.keyboard.press('Control+Shift+w');
  await watson.waitFor({state: 'hidden'});
  await focus(board);
  await page.keyboard.press('Control+Shift+w');
  await focus(composer);
  assert.equal(await composer.inputValue(), 'A question to finish later.');
  await page.keyboard.press('Escape');
  await focus(board);

  const card = board.locator('#cards-layer [data-card]').first();
  await card.click();
  await page.keyboard.press('Control+Shift+p');
  const palette = page.getByRole('dialog', {name: 'Command palette'});
  await palette.getByRole('searchbox').fill('Ask Watson about selection');
  await palette.getByRole('button', {name: 'Ask Watson about selection', exact: true}).click();
  await focus(composer);
  assert.equal(await composer.inputValue(), 'A question to finish later.');
  assert.match(await watson.locator('[data-attachment-summary]').innerText(), /1 attached/);
  assert(await editor.isHidden());
  assert.deepEqual(errors, []);
  console.log('PASS research drafts, responsive panels, Escape focus, literal question marks and selection context');
} finally {
  await app.close();
  await fs.rm(root, {recursive: true, force: true});
}

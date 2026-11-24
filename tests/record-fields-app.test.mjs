import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { _electron as electron } from 'playwright';
import { boardControl, enterInvestigation } from './startup-helper.mjs';

const require = createRequire(import.meta.url);
const profile = await mkdtemp(join(tmpdir(), 'record-fields-app-'));
const env = { ...process.env, TH_TEST_USERDATA: profile };
delete env.ELECTRON_RUN_AS_NODE;
let app;

try {
  app = await electron.launch({
    executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'],
    env,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await enterInvestigation(page);

  await page.locator('#cards-layer').getByRole('heading', { name: 'Eleanor Hayes', exact: true }).click();
  if (await page.locator('#restore-inspector').isVisible()) await page.locator('#restore-inspector').click();
  const dossier = page.locator('#inspector .record-fields-inspector');
  assert.equal(await dossier.getByLabel('Review status', { exact: true }).count(), 0);
  await dossier.getByRole('checkbox', { name: 'Witness', exact: true }).check();

  await dossier.getByRole('button', { name: 'Manage custom fields…', exact: true }).click();
  const manager = page.getByRole('dialog', { name: 'Custom fields', exact: true });
  await manager.getByRole('button', { name: /Investigation role Person/ }).click();
  await manager.getByRole('button', { name: 'Witness', exact: true }).click();
  await manager.getByRole('textbox', { name: 'Option name', exact: true }).fill('On-site witness');
  await manager.getByRole('button', { name: 'Save option name', exact: true }).click();
  await manager.getByRole('status').filter({ hasText: 'Option name saved.' }).waitFor();
  await manager.getByRole('button', { name: 'Close', exact: true }).click();
  assert(await dossier.getByRole('checkbox', { name: 'On-site witness', exact: true }).isChecked());

  const boardFilters = page.locator('#board-filters');
  if (await boardFilters.isVisible()) await boardFilters.click();
  const filterDisclosure = page.locator('#tag-filters > [data-filter-more] > summary').first();
  if (await filterDisclosure.isVisible() && !await filterDisclosure.evaluate(node => node.parentElement.open)) {
    await filterDisclosure.click();
  }
  const field = page.locator('#tag-filters').getByLabel('Custom field', { exact: true });
  assert.equal(await page.locator('#tag-filters').getByLabel('Review status', { exact: true }).count(), 0);
  await field.focus();
  await field.selectOption({ label: 'Investigation role · Person' });
  assert(await field.evaluate(control => document.activeElement === control));
  await page.locator('#tag-filters').getByLabel('Field option', { exact: true }).selectOption({ label: 'On-site witness' });
  assert.equal(await page.locator('#cards-layer .evidence-card').count(), 1);

  await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
  await page.locator('[data-inspect-source]').first().click();
  if (await page.locator('#restore-inspector').isVisible()) await page.locator('#restore-inspector').click();
  const sourceFields = page.locator('#source-dossier-panel-details .record-fields-inspector');
  const provenance = sourceFields.getByLabel('Provenance', { exact: true });
  await provenance.selectOption({ label: 'Firsthand' });
  assert.equal(await provenance.locator('option:checked').textContent(), 'Firsthand');
  assert.equal(await sourceFields.getByLabel('Review status', { exact: true }).count(), 0);
  await page.locator('#sources-panel .workspace-filter-trigger').click();
  const sourceFilters = page.locator('#sources-panel .record-fields-filters');
  assert.equal(await sourceFilters.getByLabel('Review status', { exact: true }).count(), 0);
  await sourceFilters.getByLabel('Custom field', { exact: true }).selectOption({ label: 'Provenance · Source' });
  await sourceFilters.getByLabel('Field option', { exact: true }).selectOption({ label: 'Firsthand' });
  assert.equal(await page.locator('#sources-panel [data-inspect-source]').count(), 1);

  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    window.unmaximize();
    window.setSize(1050, 730);
    window.webContents.setZoomFactor(1.25);
  });
  await page.waitForFunction(() => Math.abs(devicePixelRatio - 1.25) < .01);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sourceFields.getByRole('button', { name: 'Manage custom fields…', exact: true }).click();
  await manager.getByRole('button', { name: /Provenance Source/ }).click();
  await manager.getByRole('button', { name: 'Firsthand', exact: true }).click();
  await manager.getByLabel('Merge into').focus();
  assert.equal(await manager.evaluate(node => [...node.querySelectorAll('.record-fields-list,.record-fields-editor')]
    .every(pane => pane.scrollWidth <= pane.clientWidth + 1)), true);
  assert.equal(await manager.evaluate(node => node.getAnimations({ subtree: true }).length), 0);
  assert.deepEqual(errors, []);
  console.log('PASS classification in board and source Details, rename, filters and keyboard focus at 125%');
} finally {
  await app?.close();
  const target = await realpath(profile);
  if (dirname(target) === await realpath(tmpdir()) && basename(target).startsWith('record-fields-app-')) {
    await rm(target, { recursive: true, force: true });
  }
}

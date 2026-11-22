import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {access, mkdir, mkdtemp, readFile, readdir, realpath, rm, unlink, writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {_electron as electron, chromium} from 'playwright';
import {addEvidence, card, sampleProject, validateProject} from '../src/core.mjs';
import {addClaim, newClaim, placeClaim} from '../src/relationship-claims.mjs';
import {createWatch} from '../src/research-watches.mjs';
import {boardControl} from './startup-helper.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const {productName} = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const nativeName = process.platform === 'win32' ? `${productName}.exe`
  : process.platform === 'darwin' ? `${productName}.app/Contents/MacOS/${productName}` : productName;
const executable = process.env.TH_PACKAGED_EXE ||
  path.join(root, 'release', `${productName}-${process.platform}-${process.arch}`, nativeName);

async function startPreview(onCleanup) {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const {port} = socket.address();
  await new Promise(resolve => socket.close(resolve));
  const server = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {cwd: root, windowsHide: true});
  const exit = once(server, 'exit');
  onCleanup(async () => {
    if (server.exitCode === null && server.signalCode === null) server.kill();
    await exit;
  });
  server.stderr.pipe(process.stderr, {end: false});
  await Promise.race([
    once(server.stdout, 'data'),
    exit.then(([code]) => { throw Error(`Web preview exited with code ${code}. Build the web companion first.`); }),
  ]);
  return `http://127.0.0.1:${port}/`;
}

async function projectAction(page, action) {
  await page.locator('#file-menu-button').click();
  await page.locator(`[data-file=${action}]`).click();
}

async function waitForProject(page, title) {
  await page.waitForFunction(name => !document.body.classList.contains('case-desk-open') &&
    document.querySelector('#project-title')?.textContent === name, title);
}

async function editNotebook(page, before, after) {
  await (await boardControl(page, '[data-panel=notebook]', 'navigation')).click();
  const notebook = page.locator('#notebook');
  await page.waitForFunction(value => document.querySelector('#notebook')?.value === value, before);
  if (after !== undefined) {
    await notebook.fill(after);
    await notebook.blur();
    assert.equal(await page.evaluate(() => window.flushProject()), true);
  }
}

async function browserImport(page, file, title) {
  await page.locator('html[data-startup-state=ready]').waitFor();
  const chooser = page.waitForEvent('filechooser');
  if (await page.locator('#case-desk').isVisible()) await page.locator('[data-case-action=import]').first().click();
  else await projectAction(page, 'import');
  await (await chooser).setFiles(file);
  await waitForProject(page, title);
}

async function browserExport(page, target) {
  const download = page.waitForEvent('download');
  await projectAction(page, 'export');
  await page.locator('[data-file-choice=research]').click();
  await (await download).saveAs(target);
  return readJSON(target);
}

const readJSON = async file => JSON.parse(await readFile(file, 'utf8'));
const embeddedBytes = (bundle, assetPath) => Buffer.from(bundle.assets.find(asset => asset.path === assetPath).data, 'base64');

test('packaged desktop and served browser edit and transfer projects in both directions', {timeout: 120000}, async t => {
  await access(executable).catch(() => { throw Error(`Build the packaged desktop app first. Missing ${executable}`); });
  const tempParent = await realpath(tmpdir());
  const temp = await mkdtemp(path.join(tempParent, 'lazarus-web-transfer-'));
  const desktopDir = path.join(temp, 'desktop');
  const profile = path.join(temp, 'profile');
  const desktopExport = path.join(temp, 'desktop-export.lpbundle');
  const browserExportPath = path.join(temp, 'browser-export.lpbundle');
  const linkedFile = path.join(temp, 'linked-original.txt');
  const cleanup = [];
  t.after(async () => {
    const failures = [];
    for (const close of cleanup.reverse()) {
      await close().catch(error => failures.push(error));
    }
    const actual = await realpath(temp).catch(() => null);
    if (actual === temp && path.dirname(actual) === tempParent) {
      await rm(actual, {recursive: true, force: true, maxRetries: 8, retryDelay: 150});
    }
    if (failures.length) throw new AggregateError(failures, 'Transfer test cleanup failed');
  });
  await Promise.all([mkdir(path.join(desktopDir, 'assets'), {recursive: true}), mkdir(profile)]);

  const original = sampleProject();
  original.title = 'Desktop transfer case';
  const originalBytes = Buffer.from('Desktop source with a Unicode witness: Zoë.');
  const linked = {id: 'linked-test-source', title: 'Linked original', kind: 'document', linked: true, fileName: path.basename(linkedFile)};
  original.sources.push(linked);
  const person = addEvidence(original, {...card('person'), title: 'Second witness'});
  const firstPerson = original.evidence.find(item => item.type === 'person');
  const claim = addClaim(original, newClaim(firstPerson.id, person.evidenceId, {
    type: 'Interviewed', citations: [{sourceId: linked.id, locator: 'Line 1'}],
  }));
  placeClaim(original, claim.id, original.boards[0].id);
  const watch = createWatch({title: 'Desktop-only watch', kind: 'page', urls: 'https://example.test/private-case-source'});
  watch.paused = true;
  original.research.watches.push(watch);
  await Promise.all([
    writeFile(path.join(desktopDir, 'project.json'), JSON.stringify(validateProject(original))),
    writeFile(path.join(profile, 'linked-sources.json'), JSON.stringify({[`${desktopDir}|${linked.id}`]: linkedFile})),
  ]);

  const desktopEnv = {...process.env, TH_TEST_DIR: desktopDir, TH_TEST_USERDATA: profile,
    TH_TEST_EXPORT: desktopExport, TH_TEST_BUNDLE: browserExportPath};
  delete desktopEnv.ELECTRON_RUN_AS_NODE;
  delete desktopEnv.TH_TEST_GUIDED_FILES;
  const desktopApp = await electron.launch({executablePath: executable, cwd: root, env: desktopEnv, timeout: 30000});
  cleanup.push(() => desktopApp.close());
  const desktop = await desktopApp.firstWindow();
  const desktopErrors = [];
  desktop.on('pageerror', error => desktopErrors.push(error.message));
  desktop.on('dialog', dialog => dialog.accept());
  await desktop.waitForSelector('html[data-startup-state=ready]');
  await desktop.locator('[data-case-action=open]').click();
  await waitForProject(desktop, original.title);

  await projectAction(desktop, 'export');
  await desktop.locator('#toast').filter({hasText: 'Linked file is missing'}).waitFor();
  await assert.rejects(access(desktopExport), {code: 'ENOENT'});
  await writeFile(linkedFile, originalBytes);
  await projectAction(desktop, 'export');
  await desktop.locator('#toast').filter({hasText: 'Research bundle exported'}).waitFor();
  const initialBundle = await readJSON(desktopExport);
  const portableSource = initialBundle.project.sources.find(source => source.id === linked.id);
  assert.equal(portableSource.linked, undefined);
  assert.deepEqual(embeddedBytes(initialBundle, portableSource.asset), originalBytes);

  const url = await startPreview(close => cleanup.push(close));
  const browser = await chromium.launch();
  cleanup.push(() => browser.close());
  const browserErrors = [];
  const web = await browser.newPage({viewport: {width: 1440, height: 900}});
  web.on('pageerror', error => browserErrors.push(error.message));
  await web.goto(url);
  await browserImport(web, desktopExport, original.title);
  const browserEdit = 'Browser edit of a desktop case. The signed statement cites line 1.';
  await editNotebook(web, original.notebook, browserEdit);
  const returned = await browserExport(web, browserExportPath);
  assert.equal(returned.project.notebook, browserEdit);
  assert.equal(returned.project.id, initialBundle.project.id);
  for (const registry of ['boards', 'cards', 'connections', 'relationshipClaims', 'research']) {
    assert.deepEqual(returned.project[registry], initialBundle.project[registry], registry);
  }
  assert.deepEqual(returned.project.views, initialBundle.project.views.map(view => ({...view, needsReview: true})));
  assert.deepEqual(embeddedBytes(returned, portableSource.asset), originalBytes);

  await projectAction(desktop, 'import');
  await desktop.locator('#toast').filter({hasText: 'Research bundle exported'}).waitFor({state: 'hidden'});
  await editNotebook(desktop, browserEdit);
  const [importedDesktop] = (await readdir(desktopDir)).filter(name => name.startsWith(`${original.title} (imported`));
  assert.ok(importedDesktop);
  assert.deepEqual(await readFile(path.join(desktopDir, importedDesktop, portableSource.asset)), originalBytes);
  assert.equal((await readJSON(path.join(desktopDir, 'project.json'))).notebook, original.notebook);

  const webTitle = 'Browser transfer case';
  await projectAction(web, 'case-desk');
  await web.locator('[data-case-action=new]').first().click();
  await web.getByRole('dialog').getByLabel('Investigation name').fill(webTitle);
  await web.getByRole('button', {name: 'Create investigation', exact: true}).click();
  await waitForProject(web, webTitle);
  const webEvidenceText = 'Evidence created by the browser: Zürich.';
  const webOriginalBytes = Buffer.from(webEvidenceText);
  await web.locator('#viewport').evaluate((board, contents) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([contents], 'browser-source.txt', {type: 'text/plain'}));
    const bounds = board.getBoundingClientRect();
    board.dispatchEvent(new DragEvent('drop', {bubbles: true, dataTransfer: transfer,
      clientX: bounds.left + 100, clientY: bounds.top + 100}));
  }, webEvidenceText);
  await web.locator('.evidence-card').filter({hasText: 'browser-source.txt'}).waitFor();
  const browserNote = 'Browser-origin case notebook';
  await editNotebook(web, '', browserNote);
  const webOriginal = await browserExport(web, browserExportPath);
  const webSource = webOriginal.project.sources.find(source => source.title === 'browser-source.txt');
  assert.deepEqual(embeddedBytes(webOriginal, webSource.asset), webOriginalBytes);

  await projectAction(desktop, 'import');
  await waitForProject(desktop, webTitle);
  const desktopEdit = 'Desktop edit of a browser-origin case';
  await editNotebook(desktop, browserNote, desktopEdit);
  const [webCaseDir] = (await readdir(desktopDir)).filter(name => name.startsWith(`${webTitle} (imported`));
  assert.ok(webCaseDir);
  assert.deepEqual(await readFile(path.join(desktopDir, webCaseDir, webSource.asset)), webOriginalBytes);
  await unlink(desktopExport);
  await projectAction(desktop, 'export');
  await desktop.locator('#toast').filter({hasText: 'Research bundle exported'}).waitFor();
  const desktopReturned = await readJSON(desktopExport);
  assert.equal(desktopReturned.project.id, webOriginal.project.id);
  assert.equal(desktopReturned.project.notebook, desktopEdit);
  assert.deepEqual(embeddedBytes(desktopReturned, webSource.asset), webOriginalBytes);

  const clean = await browser.newPage({viewport: {width: 1440, height: 900}});
  clean.on('pageerror', error => browserErrors.push(error.message));
  await clean.goto(url);
  await browserImport(clean, desktopExport, webTitle);
  await editNotebook(clean, desktopEdit);
  assert.deepEqual(desktopErrors, []);
  assert.deepEqual(browserErrors, []);
  console.log(`Verified bidirectional transfer with Chromium ${browser.version()} and ${executable}`);
});

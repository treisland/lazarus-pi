import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import storage from '../electron/storage.cjs';
import {sampleProject} from '../src/core.mjs';
import {checkBundleCapacity, readWebBundle, writeWebBundle} from '../src/web-bundle.mjs';

const {Store} = storage;
const assetPath = 'assets/source.txt';
const contents = Uint8Array.from({length: 50003}, (_, index) => index % 256);
const hash = createHash('sha256').update(contents).digest('hex');

test('combined project and base64 assets must fit the portable envelope', () => {
  const MiB = 1024 * 1024;
  const project = {text: 'x'.repeat(18 * MiB)};
  const asset = length => ({path: assetPath, bytes: {length}});
  assert.doesNotThrow(() => checkBundleCapacity(project, [asset(98 * MiB)]));
  assert.throws(() => checkBundleCapacity(project, [asset(100 * MiB)]), /150 MiB portable bundle limit/);
});

function fixture() {
  const project = sampleProject();
  for (const source of project.sources.slice(0, 2)) {
    source.asset = assetPath;
    source.kind = 'document';
  }
  return project;
}

function container(project = fixture(), assets = [{path: assetPath, hash, data: Buffer.from(contents).toString('base64')}]) {
  return {format: 'lazarus-pi-bundle', version: 1, project, assets};
}

function blob(value) {
  return new Blob([JSON.stringify(value)]);
}

test('desktop and browser round-trip both ways with stable project data and original bytes', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'lazarus-web-bundle-'));
  const store = new Store();
  t.after(async () => {
    await store.release();
    await rm(dir, {recursive: true, force: true});
  });
  const project = fixture();
  await store.attach(dir, project.id);
  await writeFile(path.join(dir, assetPath), contents);
  const desktopFile = path.join(dir, 'desktop.lpbundle');
  const browserFile = path.join(dir, 'browser.lpbundle');
  await store.exportBundle(project, desktopFile);
  const inBrowser = await readWebBundle(new Blob([await readFile(desktopFile)]));
  assert.deepEqual(inBrowser.project, project);
  assert.deepEqual(inBrowser.assets, [{path: assetPath, hash, bytes: contents}]);

  inBrowser.project.notebook = 'Browser note';
  const browserExport = await writeWebBundle(inBrowser.project, inBrowser.assets);
  await writeFile(browserFile, new Uint8Array(await browserExport.arrayBuffer()));
  const inDesktop = await store.readBundle(browserFile);
  assert.deepEqual(inDesktop.project, inBrowser.project);
  assert.equal(inDesktop.assets.length, 1);
  assert.equal(inDesktop.assets[0].data, Buffer.from(contents).toString('base64'));

  const imported = path.join(dir, 'imported');
  await mkdir(path.join(imported, 'assets'), {recursive: true});
  for (const asset of inDesktop.assets) await writeFile(path.join(imported, asset.path), Buffer.from(asset.data, 'base64'));
  await store.attach(imported, inDesktop.project.id);
  inDesktop.project.notebook += '\nDesktop note';
  await store.save(inDesktop.project);
  await store.exportBundle(await store.load(imported), desktopFile);
  const reopened = await readWebBundle(new Blob([await readFile(desktopFile)]));
  assert.deepEqual(reopened.project, inDesktop.project);
  assert.deepEqual(reopened.assets, inBrowser.assets);
});

test('a browser-created bundle can be read by the desktop importer', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'lazarus-web-origin-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const file = path.join(dir, 'browser-origin.lpbundle');
  const project = fixture();
  const output = await writeWebBundle(project, [{path: assetPath, bytes: contents}]);
  await writeFile(file, new Uint8Array(await output.arrayBuffer()));
  const incoming = await new Store().readBundle(file);
  assert.deepEqual(incoming.project, project);
  assert.equal(incoming.assets[0].hash, hash);
});

test('rejects corrupt, unsafe, duplicate, malformed and incomplete bundles', async () => {
  const valid = container();
  const asset = valid.assets[0];
  const replaceAssets = assets => blob({...valid, assets});
  await assert.rejects(readWebBundle(new Blob(['not JSON'])), /valid Lazarus PI/);
  await assert.rejects(readWebBundle(blob({...valid, version: 2})), /version 1/);
  await assert.rejects(readWebBundle(replaceAssets([{...asset, data: 'd3Jvbmc='}])), /integrity/);
  await assert.rejects(readWebBundle(replaceAssets([{...asset, path: 'assets/../source.txt'}])), /Unsafe/);
  await assert.rejects(readWebBundle(replaceAssets([{...asset, path: 'assets/CON.txt'}])), /Unsafe/);
  await assert.rejects(readWebBundle(replaceAssets([{...asset, path: 'assets/source.html'}])), /Unsupported/);
  await assert.rejects(readWebBundle(replaceAssets([asset, {...asset, path: 'assets/SOURCE.txt'}])), /duplicate/);
  await assert.rejects(readWebBundle(replaceAssets([])), /missing/);
  await assert.rejects(readWebBundle(replaceAssets(Array(5001).fill(null))), /5,000/);
  await assert.rejects(readWebBundle({size: 150 * 1024 * 1024 + 1, text: assert.fail}), /150 MiB/);
  await assert.rejects(writeWebBundle(valid.project, []), /missing/);
  await assert.rejects(writeWebBundle(valid.project, [{path: assetPath, hash, bytes: Uint8Array.of(1)}]), /integrity/);
});

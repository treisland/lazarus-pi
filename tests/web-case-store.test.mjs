import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {chromium} from 'playwright';

const origin = 'http://localhost:8812';

test('browser case storage commits revisions, rejects stale saves, and restores prior assets', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  await context.route(`${origin}/**`, async route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/') return route.fulfill({contentType: 'text/html', body: '<!doctype html><title>Case storage test</title>'});
    if (!/^\/[\w-]+\.mjs$/.test(pathname)) return route.abort();
    const body = await readFile(new URL(`../src${pathname}`, import.meta.url), 'utf8');
    return route.fulfill({contentType: 'text/javascript', body});
  });

  const page = await context.newPage();
  const other = await context.newPage();
  await Promise.all([page.goto(origin), other.goto(origin)]);

  const id = await page.evaluate(async () => {
    const {blankProject} = await import('/core.mjs');
    const {openWebCaseStore} = await import('/web-case-store.mjs');
    const store = await openWebCaseStore();
    const project = blankProject('First revision');
    project.sources.push({id: 'source-one', kind: 'document', title: 'Sample source', asset: 'assets/source.txt'});
    const {id} = await store.create({project, assets: [{path: 'assets/source.txt', bytes: new Uint8Array([1, 2, 3])}], isDraft: true});
    store.close();
    return id;
  });

  await page.reload();
  const load = async caseId => {
    const {openWebCaseStore} = await import('/web-case-store.mjs');
    window.store = await openWebCaseStore();
    window.caseFile = await window.store.read(caseId);
    return {revision: window.caseFile.revision, title: window.caseFile.project.title};
  };
  const both = await Promise.all([page.evaluate(load, id), other.evaluate(load, id)]);
  assert.deepEqual(both, [{revision: 1, title: 'First revision'}, {revision: 1, title: 'First revision'}]);

  const edited = await page.evaluate(async () => {
    const {id, revision, project} = window.caseFile;
    project.title = 'Committed title';
    const pending = window.store.save(id, revision, {
      project,
      assets: [{path: 'assets/source.txt', bytes: new Uint8Array([4, 5, 6])}],
      isDraft: false
    });
    project.title = 'Mutated after save call';
    const saved = await pending;
    return {revision: saved.revision, title: saved.project.title, isDraft: saved.isDraft};
  });
  assert.deepEqual(edited, {revision: 2, title: 'Committed title', isDraft: false});

  const stale = await other.evaluate(async () => {
    const {id, revision, project} = window.caseFile;
    try {
      await window.store.save(id, revision, {project: {...project, title: 'Stale edit'}});
      return null;
    } catch (error) {
      return {name: error.name, message: error.message};
    }
  });
  assert.equal(stale?.name, 'WebCaseConflict');
  assert.match(stale.message, /Download a backup/);
  await page.evaluate(caseId => window.store.assertRevision(caseId, 2), id);
  await assert.rejects(other.evaluate(caseId => window.store.assertRevision(caseId, 1), id), /This case changed in another tab/);

  const aborted = await page.evaluate(async caseId => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = put.apply(this, args);
      if (this.name === 'cases') request.addEventListener('success', () => this.transaction.abort());
      return request;
    };
    try {
      await window.store.save(caseId, 2, {project: {...window.caseFile.project, title: 'Interrupted write'}});
      return false;
    } catch {
      return true;
    } finally {
      IDBObjectStore.prototype.put = put;
    }
  }, id);
  assert.equal(aborted, true);

  const quotaError = await page.evaluate(async caseId => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === 'assets') throw new DOMException('Injected quota failure', 'QuotaExceededError');
      return add.apply(this, args);
    };
    try {
      await window.store.save(caseId, 2, {assets: [{path: 'assets/source.txt', bytes: new Uint8Array([7])}]});
      return null;
    } catch (error) {
      return error.message;
    } finally {
      IDBObjectStore.prototype.add = add;
    }
  }, id);
  assert.match(quotaError, /Browser storage is full/);

  const sizeError = await page.evaluate(async caseId => {
    const {addEvidence, card} = await import('/core.mjs');
    const {project} = await window.store.read(caseId);
    const text = 'a'.repeat(10000);
    for (let i = 0; i < 2200; i++) addEvidence(project, {...card('note'), text});
    try {
      await window.store.save(caseId, 2, {project});
    } catch (error) {
      return error.message;
    }
    return null;
  }, id);
  assert.match(sizeError, /20 MiB project data limit/);

  const recovered = await other.evaluate(async caseId => {
    const saved = await window.store.read(caseId);
    const restored = await window.store.recover(caseId, saved.revision);
    const [summary] = await window.store.list();
    return {
      saved: {revision: saved.revision, title: saved.project.title, bytes: [...saved.assets[0].bytes]},
      restored: {revision: restored.revision, title: restored.project.title, bytes: [...restored.assets[0].bytes]},
      listed: {title: summary.title, isDraft: summary.isDraft, canRecover: summary.canRecover}
    };
  }, id);
  assert.deepEqual(recovered, {
    saved: {revision: 2, title: 'Committed title', bytes: [4, 5, 6]},
    restored: {revision: 3, title: 'First revision', bytes: [1, 2, 3]},
    listed: {title: 'First revision', isDraft: false, canRecover: true}
  });

  const discard = await page.evaluate(async caseId => {
    const draft = await window.store.create({project: window.caseFile.project, isDraft: true});
    const editedDraft = await window.store.save(draft.id, draft.revision, {workspace: {panel: 'board'}});
    const failure = async (id, revision) => {
      try {
        await window.store.remove(id, revision, {draftOnly: true});
        return null;
      } catch (error) {
        return {name: error.name, message: error.message};
      }
    };
    const stale = await failure(draft.id, draft.revision);
    const promoted = await failure(caseId, 3);
    await window.store.remove(draft.id, editedDraft.revision, {draftOnly: true});
    return {stale, promoted, removed: await window.store.read(draft.id)};
  }, id);
  assert.equal(discard.stale.name, 'WebCaseConflict');
  assert.match(discard.promoted.message, /already saved/);
  assert.equal(discard.removed, null);
});

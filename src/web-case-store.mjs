import {validateProject} from './core.mjs';
import {checkProjectSize} from './web-bundle.mjs';

const DATABASE_NAME = 'lazarus-pi-web';
const CASES = 'cases';
const ASSETS = 'assets';
const LINKS = 'linked-files';
const SETTINGS = 'settings';

function storageError(error) {
  if (error?.name === 'QuotaExceededError') {
    return new Error('Browser storage is full. Download a backup, then free storage and try again.', {cause: error});
  }
  if (['SecurityError', 'InvalidStateError'].includes(error?.name)) {
    return new Error('Browser storage is unavailable. Check this site’s storage settings or reload and try again.', {cause: error});
  }
  return error || new Error('Browser storage is unavailable. Check this site’s storage settings and try again.');
}

export class WebCaseConflict extends Error {
  constructor() {
    super('This case changed in another tab. Download a backup of your edits, then reopen the case to load the latest saved version.');
    this.name = 'WebCaseConflict';
  }
}

export function openWebCaseStore({indexedDB = globalThis.indexedDB, name = DATABASE_NAME} = {}) {
  return new Promise((resolve, reject) => {
    if (!indexedDB) throw storageError();
    let request;
    try {
      request = indexedDB.open(name, 3);
    } catch (error) {
      throw storageError(error);
    }
    request.onupgradeneeded = event => {
      if (event.oldVersion === 0) {
        request.result.createObjectStore(CASES, {keyPath: 'id'});
        request.result.createObjectStore(ASSETS);
      }
      if (event.oldVersion < 2) request.result.createObjectStore(LINKS);
      if (event.oldVersion < 3) request.result.createObjectStore(SETTINGS);
    };
    request.onerror = () => reject(storageError(request.error));
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Close other Lazarus PI tabs, then reload to update browser storage.'));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(createStore(db));
    };
  });
}

function createStore(db) {
  function transact(names, mode, action) {
    return new Promise((resolve, reject) => {
      let tx;
      try {
        tx = mode === 'readwrite'
          ? db.transaction(names, mode, {durability: 'strict'})
          : db.transaction(names, mode);
      } catch (error) {
        throw storageError(error);
      }
      let result;
      let failure;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(storageError(failure || tx.error));
      tx.onerror = event => { failure ??= event.target.error; };
      const run = callback => {
        try {
          callback();
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      const read = (request, callback) => {
        request.onsuccess = () => run(() => callback(request.result));
      };
      run(() => action(tx, read, value => { result = value; }));
    });
  }

  function publicRecord(record) {
    const {id, revision, current, previous} = record;
    const {assetVersion, ...snapshot} = current;
    return {id, revision, ...snapshot, canRecover: !!previous};
  }

  function readFull(tx, read, record, done) {
    const assetVersion = record.current.assetVersion;
    const withAssets = assets => done({...publicRecord(record), assets});
    if (assetVersion === null) {
      withAssets([]);
      return;
    }
    read(tx.objectStore(ASSETS).get([record.id, assetVersion]), assets => {
      if (!assets) throw new Error('The saved case is missing its local assets. Restore it from a portable backup.');
      withAssets(assets);
    });
  }

  function update(id, expectedRevision, change) {
    return transact([CASES, ASSETS, LINKS], 'readwrite', (tx, read, done) => {
      const cases = tx.objectStore(CASES);
      read(cases.get(id), record => {
        if (!record || record.revision !== expectedRevision) throw new WebCaseConflict();
        change(tx, cases, read, done, record);
      });
    });
  }

  function pruneAssets(tx, before, after) {
    const retained = new Set([after?.current.assetVersion, after?.previous?.assetVersion]);
    for (const version of new Set([before.current.assetVersion, before.previous?.assetVersion])) {
      if (Number.isInteger(version) && !retained.has(version)) tx.objectStore(ASSETS).delete([before.id, version]);
    }
  }

  return {
    watsonSoundtrack() {
      return transact([SETTINGS], 'readonly', (tx, read, done) => {
        read(tx.objectStore(SETTINGS).get('watson-soundtrack'), done);
      });
    },
    setWatsonSoundtrack(track) {
      return transact([SETTINGS], 'readwrite', tx => {
        const settings = tx.objectStore(SETTINGS);
        if (track) settings.put(track, 'watson-soundtrack');
        else settings.delete('watson-soundtrack');
      });
    },

    async create(initial) {
      const {project, assets = [], workspace = null, isDraft = false, links = []} = structuredClone(initial);
      validateProject(project);
      checkProjectSize(project);
      const id = globalThis.crypto.randomUUID();
      const revision = 1;
      const assetVersion = assets.length ? revision : null;
      const current = {project, workspace, isDraft, updatedAt: new Date().toISOString(), assetVersion};
      const record = {id, revision, current, previous: null};
      return transact([CASES, ASSETS, LINKS], 'readwrite', (tx, _read, done) => {
        tx.objectStore(CASES).add(record);
        if (assetVersion !== null) tx.objectStore(ASSETS).add(assets, [id, assetVersion]);
        for (const {sourceId, handle} of links) tx.objectStore(LINKS).add(handle, [id, sourceId]);
        done({...publicRecord(record), assets});
      });
    },

    link(caseId, sourceId, handle) {
      return transact([CASES, LINKS], 'readwrite', (tx, read) => {
        read(tx.objectStore(CASES).getKey(caseId), key => {
          if (!key) throw new Error('This investigation is unavailable.');
          tx.objectStore(LINKS).put(handle, [caseId, sourceId]);
        });
      });
    },

    linked(caseId, sourceId) {
      return transact([LINKS], 'readonly', (tx, read, done) => {
        read(tx.objectStore(LINKS).get([caseId, sourceId]), done);
      });
    },

    read(id) {
      return transact([CASES, ASSETS], 'readonly', (tx, read, done) => {
        read(tx.objectStore(CASES).get(id), record => {
          if (record) readFull(tx, read, record, done);
          else done(null);
        });
      });
    },

    assertRevision(id, expectedRevision) {
      return transact([CASES], 'readonly', (tx, read) => {
        read(tx.objectStore(CASES).get(id), record => {
          if (!record || record.revision !== expectedRevision) throw new WebCaseConflict();
        });
      });
    },

    list() {
      return transact([CASES], 'readonly', (tx, read, done) => {
        read(tx.objectStore(CASES).getAll(), records => {
          const cases = records.map(record => {
            const {project, ...summary} = publicRecord(record);
            const thumbnail = project.cover?.preview || null;
            return {...summary, title: project.title, cards: project.cards.length, thumbnail, customCover: Boolean(thumbnail)};
          });
          done(cases.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
        });
      });
    },

    async save(id, expectedRevision, changes) {
      const {project, assets, workspace, isDraft, replaceRecovery = false} = structuredClone(changes);
      if (project !== undefined) {
        validateProject(project);
        checkProjectSize(project);
      }
      return update(id, expectedRevision, (tx, cases, _read, done, before) => {
        const revision = before.revision + 1;
        const current = {...before.current, updatedAt: new Date().toISOString()};
        if (project !== undefined) current.project = project;
        if (workspace !== undefined) current.workspace = workspace;
        if (isDraft !== undefined) current.isDraft = isDraft;
        if (assets !== undefined) {
          current.assetVersion = assets.length ? revision : null;
          if (assets.length) tx.objectStore(ASSETS).add(assets, [id, revision]);
        }
        const previous = replaceRecovery ? current : project !== undefined || assets !== undefined ? before.current : before.previous;
        const record = {id, revision, current, previous};
        cases.put(record);
        pruneAssets(tx, before, record);
        done({...publicRecord(record), ...(assets === undefined ? {} : {assets})});
      });
    },

    recover(id, expectedRevision) {
      return update(id, expectedRevision, (tx, cases, read, done, before) => {
        if (!before.previous) throw new Error('There is no earlier saved version of this case.');
        const current = {...before.previous, isDraft: before.current.isDraft, updatedAt: new Date().toISOString()};
        const record = {id, revision: before.revision + 1, current, previous: before.current};
        cases.put(record);
        readFull(tx, read, record, done);
      });
    },

    remove(id, expectedRevision, {draftOnly = false} = {}) {
      return update(id, expectedRevision, (tx, cases, _read, _done, record) => {
        if (draftOnly && !record.current.isDraft) throw Error('This investigation is already saved.');
        cases.delete(id);
        tx.objectStore(LINKS).delete(IDBKeyRange.bound([id, ''], [id, '\uffff']));
        pruneAssets(tx, record);
      });
    },

    close() {
      db.close();
    }
  };
}

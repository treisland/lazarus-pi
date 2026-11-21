const fs = require('node:fs/promises');
const path = require('node:path');
const { atomicWrite } = require('./storage.cjs');

function gumshoeConnections(profile, safeStorage) {
  const file = path.join(profile, 'gumshoe-connections.json');
  let pending = Promise.resolve();
  const model = () => import('./gumshoe-model.mjs');
  async function read() {
    try { return JSON.parse(await fs.readFile(file, 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
  }
  function publicConnections(records) {
    return Object.fromEntries(Object.entries(records).map(([name, record]) => [name, {
      ...record.settings, hasKey: Boolean(record.secret),
    }]));
  }
  async function save(input) {
    const { connectionOptions } = await model();
    const settings = ['firecrawl', 'brave', 'elevenlabs'].includes(input?.provider)
      ? { provider: input.provider } : connectionOptions(input);
    const key = input.key;
    if (key != null && (typeof key !== 'string' || key.length > 4096 || !/^[\x21-\x7e]+$/.test(key))) {
      throw new Error('Enter a valid API key.');
    }
    const update = pending.then(async () => {
      const records = await read();
      let secret = input.removeKey ? undefined : records[settings.provider]?.secret;
      if (!input.removeKey && key && settings.provider !== 'ollama') {
        if (!await safeStorage.isAsyncEncryptionAvailable()) throw new Error('Secure key storage is unavailable.');
        secret = (await safeStorage.encryptStringAsync(key)).toString('base64');
      }
      records[settings.provider] = { settings, secret };
      await fs.mkdir(profile, { recursive: true });
      await atomicWrite(file, JSON.stringify(records));
      return publicConnections(records);
    });
    pending = update.catch(() => {});
    return update;
  }
  async function get(provider) {
    if (!['ollama', 'openai', 'anthropic', 'firecrawl', 'brave', 'elevenlabs'].includes(provider)) throw new Error('Select a connection.');
    const record = (await read())[provider];
    if (!record) throw new Error(['brave', 'firecrawl'].includes(provider)
      ? 'Save this key in Research provider settings first.'
      : 'Save this connection in Watson settings first.');
    const key = record.secret
      ? (await safeStorage.decryptStringAsync(Buffer.from(record.secret, 'base64'))).result : undefined;
    return { settings: record.settings, key };
  }
  return { list: async () => publicConnections(await read()), save, get };
}

module.exports = { gumshoeConnections };

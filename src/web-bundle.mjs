import {migrateProject, validateProject} from './core.mjs';

const FORMAT = 'lazarus-pi-bundle';
const VERSION = 1;
const MIB = 1024 * 1024;
const MAX_BUNDLE_BYTES = 150 * MIB;
const MAX_PROJECT_BYTES = 20 * MIB;
export const MAX_ASSET_BYTES = 100 * MIB;
export const MAX_ASSETS = 5000;
const ASSET_PATH = /^assets\/[a-zA-Z0-9_.-]+$/;
const ASSET_EXTENSION = /\.(png|jpe?g|webp|gif|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|txt)$/i;
const WINDOWS_DEVICE = /^assets\/(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\./i;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const SHA256 = /^[a-f0-9]{64}$/;

function assetKey(path) {
  if (typeof path !== 'string' || !ASSET_PATH.test(path) || WINDOWS_DEVICE.test(path) || path.length > 262) {
    throw Error('Unsafe asset path in the project bundle.');
  }
  if (!ASSET_EXTENSION.test(path)) throw Error('Unsupported bundle asset type.');
  return path.toLowerCase();
}

export function checkProjectSize(project) {
  // The desktop importer writes an indented project.json after reading the bundle.
  if (new Blob([JSON.stringify(project, null, 2)]).size > MAX_PROJECT_BYTES) {
    throw Error('The investigation exceeds the 20 MiB project data limit.');
  }
}

export function checkBundleCapacity(project, assets) {
  const entries = assets.map(({path}) => ({path, hash: '0'.repeat(64), data: ''}));
  const overhead = new Blob([JSON.stringify({format: FORMAT, version: VERSION, project, assets: entries})]).size;
  const encoded = assets.reduce((sum, {bytes}) => sum + 4 * Math.ceil(bytes.length / 3), 0);
  if (overhead + encoded > MAX_BUNDLE_BYTES) throw Error('The investigation would exceed the 150 MiB portable bundle limit.');
}

async function assetHash(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function encodeBase64(bytes) {
  // The block size is a multiple of three, so only the final block can need padding.
  const blockSize = 24 * 1024;
  const blocks = [];
  for (let offset = 0; offset < bytes.length; offset += blockSize) {
    blocks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + blockSize))));
  }
  return blocks.join('');
}

export async function readWebBundle(file) {
  if (file.size > MAX_BUNDLE_BYTES) throw Error('Project bundle exceeds the 150 MiB file limit.');
  let bundle;
  try {
    bundle = JSON.parse(await file.text());
  } catch {
    throw Error('Choose a valid Lazarus PI project bundle.');
  }
  if (bundle?.format !== FORMAT || bundle.version !== VERSION || !Array.isArray(bundle.assets)) {
    throw Error('Choose a Lazarus PI version 1 project bundle.');
  }
  if (bundle.assets.length > MAX_ASSETS) throw Error('Project bundle exceeds the 5,000 asset limit.');
  const project = migrateProject(bundle.project);
  checkProjectSize(project);
  const assets = [];
  const assetsByPath = new Map();
  let totalBytes = 0;
  for (const entry of bundle.assets) {
    const key = assetKey(entry?.path);
    if (assetsByPath.has(key)) throw Error('The project bundle contains duplicate asset paths.');
    if (typeof entry.data !== 'string' || !BASE64.test(entry.data) || !SHA256.test(entry.hash)) {
      throw Error('Bundle asset integrity failed.');
    }
    const padding = entry.data.endsWith('==') ? 2 : entry.data.endsWith('=') ? 1 : 0;
    totalBytes += Math.floor((entry.data.length - padding) * 3 / 4);
    if (totalBytes > MAX_ASSET_BYTES) throw Error('Project bundle exceeds the 100 MiB asset limit.');
    let decoded;
    try {
      decoded = atob(entry.data);
    } catch {
      throw Error('Bundle asset integrity failed.');
    }
    const bytes = Uint8Array.from(decoded, char => char.charCodeAt(0));
    if (await assetHash(bytes) !== entry.hash) throw Error('Bundle asset integrity failed.');
    const asset = {path: entry.path, hash: entry.hash, bytes};
    assetsByPath.set(key, asset);
    assets.push(asset);
  }
  const referenced = new Set();
  for (const source of project.sources) {
    if (!source.asset) continue;
    const asset = assetsByPath.get(assetKey(source.asset));
    if (!asset) throw Error('Project bundle is missing an asset.');
    source.asset = asset.path;
    referenced.add(asset);
  }
  checkBundleCapacity(project, [...referenced]);
  return {project, assets};
}

export async function writeWebBundle(project, assets) {
  const snapshot = structuredClone(project);
  validateProject(snapshot);
  checkProjectSize(snapshot);
  const available = new Map();
  for (const asset of assets) {
    const key = assetKey(asset.path);
    if (available.has(key)) throw Error('The project contains duplicate asset paths.');
    available.set(key, asset);
  }
  const exported = new Map();
  let totalBytes = 0;
  for (const source of snapshot.sources) {
    if (!source.asset) continue;
    const key = assetKey(source.asset);
    const asset = available.get(key);
    if (!(asset?.bytes instanceof Uint8Array)) throw Error('Project bundle is missing an asset.');
    source.asset = asset.path;
    if (exported.has(key)) continue;
    if (exported.size >= MAX_ASSETS) throw Error('Project bundle exceeds the 5,000 asset limit.');
    totalBytes += asset.bytes.length;
    if (totalBytes > MAX_ASSET_BYTES) throw Error('Project bundle exceeds the 100 MiB asset limit.');
    const hash = await assetHash(asset.bytes);
    if (asset.hash !== undefined && hash !== asset.hash) throw Error('Bundle asset integrity failed.');
    exported.set(key, {path: asset.path, hash, data: encodeBase64(asset.bytes)});
  }
  const payload = new Blob([
    JSON.stringify({format: FORMAT, version: VERSION, project: snapshot, assets: [...exported.values()]}),
  ], {type: 'application/octet-stream'});
  if (payload.size > MAX_BUNDLE_BYTES) throw Error('Project bundle exceeds the 150 MiB file limit.');
  return payload;
}

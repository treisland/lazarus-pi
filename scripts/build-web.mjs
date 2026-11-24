import {copyFile, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createDemo} from '../electron/sample-project.mjs';
import audienceExport from '../electron/audience-export.cjs';

const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const source = path.join(root, 'src');
const release = path.join(root, 'release');
const output = path.join(release, 'web');
const marker = '.lazarus-pi-web-build';
const markerContents = 'Lazarus PI generated web application\n';
const policy = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com", "media-src 'self' data: blob:", "connect-src 'self'",
  "worker-src 'self' blob:", "object-src 'none'", 'frame-src https://www.youtube-nocookie.com',
  "form-action 'none'", "base-uri 'none'"
].join('; ');

async function removeTemporaryDirectory(parent, directory) {
  const actual = await realpath(directory);
  if (actual !== directory || path.dirname(actual) !== parent) {
    throw Error('Temporary directory is outside the expected build location.');
  }
  await rm(actual, {recursive: true, force: true, maxRetries: 3});
}

async function moveBuild(from, to) {
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(from, to);
      return;
    } catch (error) {
      // Windows file indexers and a local preview request may briefly hold build files open.
      if (attempt === 4 || !['EACCES', 'EBUSY', 'EPERM'].includes(error.code)) throw error;
      await delay(100 * (attempt + 1));
    }
  }
}

await mkdir(release, {recursive: true});
if (await realpath(release) !== release) throw Error('The release folder must be inside the repository.');
const existing = await lstat(output).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (existing && (!existing.isDirectory() || await realpath(output) !== output ||
  await readFile(path.join(output, marker), 'utf8').catch(() => null) !== markerContents)) {
  throw Error('The release/web folder is occupied by files outside the web build.');
}

const staging = await mkdtemp(path.join(release, '.web-build-'));
const temp = await realpath(tmpdir());
let demoDirectory;
let preserveStaging = false;
try {
  demoDirectory = await mkdtemp(path.join(temp, 'lazarus-web-demo-'));
  const site = path.join(staging, 'site');
  const vendor = path.join(site, 'vendor', 'pdfjs');
  await mkdir(vendor, {recursive: true});

  const audio = path.join(site, 'assets', 'audio');
  await mkdir(audio, {recursive: true});
  for (const name of await readdir(path.join(source, 'assets', 'audio'))) {
    await copyFile(path.join(source, 'assets', 'audio', name), path.join(audio, name));
  }
  await copyFile(path.join(root, 'desk-audio.example.json'), path.join(site, 'desk-audio.example.json'));

  const entries = await readdir(source, {withFileTypes: true});
  for (const entry of entries) {
    const {name} = entry;
    if (!entry.isFile() || !/\.(css|html|ico|mjs|svg)$/.test(name) || /^audience\./.test(name)) continue;
    const from = path.join(source, name);
    const to = path.join(site, name);
    if (name === 'index.html') {
      let html = await readFile(from, 'utf8');
      const csp = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/;
      if (!csp.test(html)) throw Error('The web entry page must include a Content Security Policy.');
      html = html.replace(csp, `<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">`);
      if (entries.some(entry => entry.name === 'web.css') && !html.includes('href="web.css"')) {
        html = html.replace('</head>', '<link rel="stylesheet" href="web.css"></head>');
      }
      await writeFile(to, html);
    } else if (name === 'ranked-board-ui.mjs') {
      const module = await readFile(from, 'utf8');
      await writeFile(to, module.replace('../desk-audio.example.json', './desk-audio.example.json'));
    } else if (name === 'source-preview.mjs' || name === 'source-previews.mjs') {
      const module = await readFile(from, 'utf8');
      await writeFile(to, module.replaceAll('../node_modules/pdfjs-dist/build/', './vendor/pdfjs/'));
    } else {
      await copyFile(from, to);
    }
  }

  const pdfjs = path.join(root, 'node_modules', 'pdfjs-dist');
  await Promise.all([
    copyFile(path.join(pdfjs, 'build', 'pdf.mjs'), path.join(vendor, 'pdf.mjs')),
    copyFile(path.join(pdfjs, 'build', 'pdf.worker.mjs'), path.join(vendor, 'pdf.worker.mjs')),
    copyFile(path.join(pdfjs, 'LICENSE'), path.join(vendor, 'LICENSE.txt'))
  ]);

  const {bundlePath} = await createDemo({output: path.join(demoDirectory, 'Harbor'), bundle: true});
  await copyFile(bundlePath, path.join(site, 'sample.lpbundle'));
  const template = await audienceExport.audienceHTML([{title: 'Lazarus PI', cards: []}]);
  await writeFile(path.join(site, 'audience-template.txt'), template);
  const liveAudience = await readFile(path.join(source, 'audience.html'), 'utf8');
  await writeFile(path.join(site, 'web-audience.html'), liveAudience.replace('src="audience.mjs"', 'src="web-audience.mjs"'));
  await copyFile(path.join(source, 'audience.mjs'), path.join(site, 'audience.mjs'));
  const assets = (await readdir(site, {recursive: true, withFileTypes: true}))
    .filter(entry => entry.isFile())
    .map(entry => path.relative(site, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
  const workerSource = await readFile(path.join(root, 'scripts', 'web-static-worker.js'), 'utf8');
  const hash = createHash('sha256').update(workerSource);
  for (const name of assets) hash.update(name).update(await readFile(path.join(site, name)));
  const manifest = JSON.stringify({version: hash.digest('hex'), assets});
  await writeFile(path.join(site, 'web-worker.js'), workerSource.replace('__WEB_STATIC_MANIFEST__', manifest));
  await writeFile(path.join(site, marker), markerContents);

  const previous = path.join(staging, 'previous');
  if (existing) await moveBuild(output, previous);
  try {
    await moveBuild(site, output);
  } catch (error) {
    if (existing) {
      try {
        await moveBuild(previous, output);
      } catch (restoreError) {
        preserveStaging = true;
        throw new AggregateError([error, restoreError], `Could not replace the web build. The previous build is at ${previous}.`);
      }
    }
    throw error;
  }
} finally {
  if (demoDirectory) await removeTemporaryDirectory(temp, demoDirectory);
  if (!preserveStaging) await removeTemporaryDirectory(release, staging);
}

console.log(`Web build ready at ${output}`);

# Deploy the Lazarus PI web companion

Build with Node.js 22.13 or newer. The output is a static site with the editor, PDF preview modules, and a fictional Harbor sample. The build machine needs to install the repository dependencies. Visitors only need a browser.

## Build and preview

```powershell
npm ci
npm run build:web
npm run serve:web
```

Open `http://127.0.0.1:4173/` in a browser. For a different port, run `npm run serve:web -- 4180`. The preview server is bound to loopback. Stop it with Ctrl+C.

## Deploy to an HTTPS static host

1. Build from the branch and commit you want to test. Record `git rev-parse HEAD` with your test results.
2. Publish the **contents** of `release/web` as the site's document root. Serve `index.html` at the site URL and retain relative paths such as `vendor/pdfjs/`. The site requires no API, server-side rendering, environment secrets, or database.
3. Serve from a dedicated HTTPS origin and keep that origin between updates so the browser can reopen cases. Send `.mjs` as `text/javascript` or `application/javascript` and `sample.lpbundle` as `application/octet-stream`. If the host supports custom response headers, set `Content-Security-Policy: frame-ancestors 'none'` to prevent embedding. Publish HTML and modules together to avoid serving mismatched versions.
4. Check the deployed files with `curl -I` or your browser's Network panel. The site root should return HTML, `app.mjs` should return JavaScript, and `sample.lpbundle` should return the bundle file. The PDF worker must also load from the same site.

## Maintainer test

In a clean browser profile, open the HTTPS URL, explore the Harbor sample, and create a new investigation. Add and move evidence cards, connect them, edit a claim, add a citation and a Notebook note, then reload and reopen the case. Download a project bundle and import it in another profile to verify recovery. Import the downloaded bundle in the packaged desktop app, make an edit there, export a fresh bundle, and import that bundle in the browser. Try the same round trip starting from a desktop case with an embedded attachment.

Cases are stored under the browser profile and site origin. A different hostname, scheme, port, or browser profile has its own storage. Download a backup before clearing site data or using a temporary browser session. Exported project bundles can contain private research and attachments.

Watson uses an optional service at the same origin as the editor. [Deploy browser Watson](web-watson-deployment.md)

Research uses a separately configured service on that origin. [Deploy browser Research](web-research-deployment.md)

## Bundle limits

The companion reads and writes Lazarus PI version 1 research bundles. Each bundle can contain up to 150 MiB, including 20 MiB of project data in the desktop save format, 100 MiB of decoded assets, and 5,000 asset entries. Files added directly in the browser can be up to 50 MiB each. Browser storage availability depends on the browser and device.

Run `npm run test:web` for the served browser workflow and storage tests. Run `npm run package` followed by `npm run test:web-transfer` to verify bidirectional transfer with the packaged desktop app. Set `LAZARUS_WEB_TEST_URL` to the hosted URL to run the browser journey against that deployment.

## Candidate verification

Source candidate `67b0153` passed all eight web tests on Windows x64. The browser journey ran at 1440 × 900 in Playwright Chromium 159.0.8154.6, Firefox 159.0, and WebKit 27.2. It covered editing, keyboard navigation, saving and reopening, conflicting tabs, failed writes, backup restore, and request monitoring. The Windows WebKit runner exercised the audio fallback because its build lacks waveform decoding.

The packaged Windows build from `67b0153` passed bidirectional browser transfer, the 21 core editor journeys, and the audio workflows and regression suites. The initial integration build at `7f1b928` passed all 52 packaged suites.

To repeat the full browser matrix in PowerShell:

```powershell
npx playwright install chromium firefox webkit
$env:LAZARUS_WEB_BROWSERS = 'chromium,firefox,webkit'
npm run test:web
```
## Keyboard shortcuts in the browser

With focus on the board canvas or a card, press `N` for Quick note, `/` to find in the investigation, or `>` for the command palette. Press `?` from any investigation workspace to open Keyboard shortcuts. These keys stay inactive while you type or use a dialog. Use the Watson button or **Research → Toggle Watson** to open Watson. `Ctrl+Shift+W` also toggles Watson when the browser passes the shortcut to the app.

Use **Case → Save project** to save explicitly, the app’s zoom menu to reset interface zoom, and **View → Toggle Focus mode** for Focus mode. The browser keeps its own save, zoom, address-bar search, and window shortcuts.

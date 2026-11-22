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
3. Configure the server to send `.mjs` as `text/javascript` or `application/javascript` and `sample.lpbundle` as `application/octet-stream`. Serve the site over HTTPS and keep the same origin between updates so the browser can reopen cases. Avoid caching HTML independently from its modules across a release.
4. Check the deployed files with `curl -I` or your browser's Network panel. The site root should return HTML, `app.mjs` should return JavaScript, and `sample.lpbundle` should return the bundle file. The PDF worker must also load from the same site.

## Maintainer test

In a clean browser profile, open the HTTPS URL, explore the Harbor sample, and create a new investigation. Add and move evidence cards, connect them, edit a claim, add a citation and a Notebook note, then reload and reopen the case. Download a project bundle and import it in another profile to verify recovery. Import the downloaded bundle in the packaged desktop app, make an edit there, export a fresh bundle, and import that bundle in the browser. Try the same round trip starting from a desktop case with an embedded attachment.

Cases are stored under the browser profile and site origin. A different hostname, scheme, port, or browser profile has its own storage. Download a backup before clearing site data or using a temporary browser session. Exported project bundles can contain private research and attachments.

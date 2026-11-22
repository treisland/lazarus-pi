# Deploy browser Research

Search, monitoring and article capture use the same Node server as the browser companion. Deploy it behind the existing HTTPS origin to preserve browser-local investigations. The static editor and local Research history remain available when the server is disabled.

## Configure the service

Use Node.js 22.13 or newer and install the checkout's dependencies. Set the following variables on the **server**. When both services are enabled, the server requires different Watson and Research access tokens.

| Variable | Value |
| --- | --- |
| `RESEARCH_WEB_ENABLED` | `1` to enable the service |
| `RESEARCH_WEB_ORIGIN` | Exact public HTTPS origin with no trailing slash, or `http://127.0.0.1:4173` for local testing |
| `RESEARCH_WEB_ACCESS_TOKEN` | Operator-issued token of 32 to 256 base64url characters |
| `RESEARCH_WEB_BRAVE_KEY` | Brave Search API credential, if configured |
| `RESEARCH_WEB_FIRECRAWL_KEY` | Firecrawl API credential, if configured. Enables Firecrawl search and article capture |

Configure at least one provider key. Supply secrets through the server's environment configuration rather than through the static build. For a local test, generate the access token with `node -p "require('node:crypto').randomBytes(32).toString('base64url')"`, then run the following commands:

```powershell
npm ci
npm run build:web
npm run serve:web
```

Open `http://127.0.0.1:4173/` locally. On a hosted site, proxy `/api/research/status`, `/api/research/search` and `/api/research/capture` from the same HTTPS origin to the loopback Node server. Preserve the browser's `Origin` and `Authorization` headers. Configure access logs to omit authorization headers and request bodies.

## Test the hosted candidate

1. Open a case and go to **Research**. Enter the Research access token. Check the provider, query and filters, then run a search. Save one result to Sources.
2. If Firecrawl is configured, fetch a recent search result's article text, review it, and save it. Confirm the saved source shows the captured text. Capture sends the displayed public URL to Firecrawl, which makes the downstream request. The service checks the requested host and the address Firecrawl reports. Capture authorization expires after ten minutes. Run the search again to obtain a fresh one. [Firecrawl Scrape API](https://docs.firecrawl.dev/api-reference/endpoint/scrape)
3. Save a search as a monitor. Run it and review its findings. Mark one reviewed and confirm it leaves the Pending queue and appears under Reviewed. Use **Enable scheduled checks in this session** and confirm the exact settings in **Review scheduled searches**. Scheduled searches run while the case is open in a visible tab. Approve again after adding a scheduled search or changing its query settings. Browsers with Web Locks restrict scheduling to one tab per local case.
4. Reload the case and check the saved search history and Review queue. Download a research bundle and import it in a clean profile. Check that Research history and saved sources transfer.
5. Restart the server with Research disabled. Confirm saved history and findings can still be reviewed locally and normal editing continues. Watson uses its own configuration.

Run `npm run test:web-research` for the browser, model and service fixtures. A live provider key is required only for the hosted acceptance test.

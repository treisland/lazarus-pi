# Deploy Watson for the Lazarus PI web companion

Watson is optional. The static web editor still opens and saves cases without a Watson service. To enable Watson, run the Node.js web server behind the same HTTPS origin as the editor. The browser sends a question and the reviewed evidence excerpts to that service only when the user chooses **Send to Watson**. The service forwards that material to the configured model. Case storage stays in the browser.

## Try locally

Use Node.js 22.13 or newer. Generate an access token in PowerShell and keep it available to enter in the Watson panel. Give the token only to people you authorize to use the configured model.

```powershell
npm ci
npm run build:web
$env:WATSON_WEB_ENABLED = '1'
$env:WATSON_WEB_ORIGIN = 'http://127.0.0.1:4173'
$env:WATSON_WEB_ACCESS_TOKEN = node -p "require('node:crypto').randomBytes(32).toString('base64url')"
$env:WATSON_WEB_PROVIDER = 'openai'
$env:WATSON_WEB_MODEL = Read-Host 'Provider model ID'
$env:WATSON_WEB_PROVIDER_KEY = Read-Host 'Provider API key' -MaskInput
$env:WATSON_WEB_ACCESS_TOKEN
npm run serve:web
```

Copy the access token printed in the terminal before starting the server. Open `http://127.0.0.1:4173/`, open a case, and select **Watson**. Enter the access token in the Watson panel. Keep the model provider key on the server.

The provider can be `openai`, `anthropic`, or `ollama`. Set `WATSON_WEB_PROVIDER_KEY` for OpenAI or Anthropic. With Ollama, install and run the requested model on the same machine as the Watson service. Set `WATSON_WEB_OLLAMA_PORT` if it listens on a port other than `11434`.

## Deploy behind HTTPS

1. Build on the review branch with `npm ci` and `npm run build:web`.
2. Set the same environment variables through your host's runtime secret configuration. Set `WATSON_WEB_ORIGIN` to the exact public HTTPS origin, including any nondefault port and without a trailing slash. Use a dedicated access token of 32 to 256 base64url characters and the actual provider model ID.
3. Run `npm run serve:web` alongside your HTTPS reverse proxy. Route the origin to the Node server on loopback, or continue serving `release/web` from your existing static host and proxy `/api/watson/status` and `/api/watson/ask` to the Node server on that same origin. Preserve the browser's `Origin` and `Authorization` headers for the Watson request.
4. In the browser's Network panel, verify the status request returns the configured provider and model. With a sample case open, send a question and confirm the only request carrying case content is the same-origin Watson request after explicit submission. Review server and proxy logging settings to keep request bodies and authorization headers out of access logs.

Deploy to the existing web companion origin to preserve access to cases already saved in that browser profile. Rotate the Watson access token in the runtime environment and restart the service to revoke the previous token.

## Review the candidate

- Open Watson with a selected sample evidence item. Confirm the panel displays the destination and the text to be sent. Remove an item, ask a question, and verify that the answer cites only submitted material.
- Open a different case or reload the browser and verify the app asks for the access token again.
- Export the original case and check that Watson did not add records or change the board. Confirm the browser editor still works on a static deployment without Watson enabled.
- Run the automated browser and service tests after `npm run build:web`. The test suite uses fixtures and does not need a live provider key.
```powershell
node --test tests/web-watson-server.test.mjs tests/web-watson-app.test.mjs
```

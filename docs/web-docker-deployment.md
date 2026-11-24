# Run the browser companion in Docker

The Linux image serves the editor and its Watson and Research APIs from one Node process. The default Compose configuration publishes the editor on loopback. An HTTPS Compose overlay adds Caddy for a public deployment. Ollama is an optional service on the private Compose network.

## Local preview on Linux or WSL2

Open a shell with Docker Engine and Docker Compose available. From the repository root, build and start the stack.

```sh
docker compose up -d --build --wait
docker compose ps
curl --fail http://127.0.0.1:4173/
```

Open [the local editor](http://127.0.0.1:4173/). Docker Compose enables Watson and Research by default. If port 4173 is in use, set `LAZARUS_WEB_PORT` and use the new port in the browser. Set `PARITY_WEB_ENABLED=0` for an editor-only deployment.

## Configure providers in the browser

1. In **Case → Settings → Watson configuration**, choose a hosted provider, enter your API key, and choose a model. Select **Save connection**, then **Test connection**.
2. In **Case → Settings → Research provider settings**, choose Brave Search or Firecrawl and enter your API key. Select **Save key**, then **Test connection**.
3. Leave the relay token variables unset for a deployment where users enter only their own provider keys. To require an access token for either service, set its variable below and rerun the same Compose command. **Browser service access** shows only the tokens the operator configured.

### Switch an existing deployment to provider keys only

Check the environment and Compose env file for `PARITY_WEB_RESEARCH_ACCESS_TOKEN` and `PARITY_WEB_WATSON_ACCESS_TOKEN`. Clear both values and keep `PARITY_WEB_ENABLED=1`. Turn off standalone operator-managed services with `RESEARCH_WEB_ENABLED=0` and `WATSON_WEB_ENABLED=0` if you previously enabled them. Rebuild and recreate the web container with the same Compose files you used to deploy it.

Open `/api/parity/status` at the deployed origin. For a provider-key-only deployment it should show `"available": true` and both `requiresWatsonAccessToken` and `requiresResearchAccessToken` should be `false`. If the status is correct and the browser still shows an old screen, save your work, close all tabs at that origin, and reopen the editor so the updated offline cache can activate.

### Runtime settings

Set the exact origin that users will open. Compose derives it from the local port or, with the HTTPS overlay, from `LAZARUS_WEB_SITE`. Override it for a custom deployment using the exact origin without a trailing slash. Provide secrets as environment variables or through a private, untracked Compose `--env-file`. The build does not consume these settings.

| Runtime setting | Purpose |
| --- | --- |
| `PARITY_WEB_ENABLED=1` | Enable personal provider connections. Defaults to `1` in Compose. |
| `PARITY_WEB_ORIGIN` | Identify the exact origin allowed to submit provider requests. |
| `PARITY_WEB_WATSON_ACCESS_TOKEN` | Optionally require a Watson relay token. |
| `PARITY_WEB_RESEARCH_ACCESS_TOKEN` | Optionally require a Research relay token. Use a distinct value if both are set. |
| `PARITY_WEB_OLLAMA_URL` | Select the operator-controlled Ollama instance when local model support is enabled. The Compose profile uses `http://ollama:11434`. |
| `PARITY_WEB_AUDIENCE_MEDIA=1` | Enable private briefing exports with Watson service access and explicitly approved audience media with Research service access. Both use temporary container storage. |

Browser Settings are where users configure their individual providers. The relay uses the credential supplied for each operation. For a deployment using operator-managed defaults, the Compose file also forwards the environment variables listed in the [Watson guide](web-watson-deployment.md) and [Research guide](web-research-deployment.md). If both operator-managed services are enabled, use a distinct access token for each one.

Optional relay tokens must be 32–256 base64url characters. Access tokens entered in **Settings → Browser service access** survive a refresh in the same tab. Use the clear buttons there to remove them. Provider settings are saved separately in the browser profile.

To run the optional Ollama service and pull a model:

```sh
export PARITY_WEB_OLLAMA_URL=http://ollama:11434
docker compose --profile ollama up -d --build --wait
docker compose --profile ollama exec ollama ollama pull qwen2.5:0.5b
```

In browser Settings, discover the installed model, select it and test the connection. An explicitly configured Ollama endpoint is shared with users who can reach the Watson relay. The Ollama port is available only on the Compose network. The `ollama-models` volume retains downloaded models across restarts.

## Deploy with HTTPS

1. Point a dedicated DNS name at the host. Set `LAZARUS_WEB_SITE` to that name. The overlay sets the shared relay origin from it. If you enable legacy operator-managed services, set their origins explicitly.
2. Make ports 80 and 443 available to Caddy. If you already have an HTTPS proxy, keep the base Compose stack on loopback and route the whole public origin to the published editor port.
3. Start the proxy overlay. Add `--profile ollama` if using the local model service. Use the same set of Compose files with lifecycle commands such as `ps`, `logs`, and `down`.

```sh
docker compose -f compose.yaml -f compose.https.yaml up -d --build --wait
```

Caddy obtains the public certificate and stores its state in `proxy-data`. The editor and APIs share the HTTPS origin. The overlay checks that every enabled relay uses that exact HTTPS origin. Relay tokens are optional for each service. Configure access control at your reverse proxy if you want to restrict access to the whole site. Set `LAZARUS_WEB_PUBLIC_SITE` to the public host name when running the Node service behind your own proxy to apply the same validation. The supplied proxy omits request headers from its runtime logs. Requests can carry case excerpts or provider credentials, so omit request headers and bodies from any additional reverse-proxy logging. [Caddy runtime logging](https://caddyserver.com/docs/caddyfile/options#log)

If you use another reverse proxy and enable private briefing exports, allow request bodies of up to 76 MiB and allow up to 90 seconds each for upload and rendering.

## Verify and update

- Run `docker compose ps` and check that the web container is healthy. Use `docker compose logs --tail=100 web` when it fails to start. A static page can be healthy with the connected services disabled.
- From a browser at the deployed origin, create a case, test the configured provider and save a result. Repeat with Watson, Research and Ollama as configured. Restart or rebuild the stack and reopen the same browser case. Verify the Ollama model still appears when the optional service is enabled.
- Deploy updates with the same Compose project, flags, and origin. Retain the Ollama and TLS volumes. Cases and personal settings belong to the browser profile. Export cases as project bundles before a profile or origin change.

### Linux deployment validation

The integration check ran on Ubuntu 24.04 under WSL2, Linux x64, with Docker Engine 28.5.2 and Compose v2.40.3. The web image booted as the non-root `node` user with a read-only root filesystem. The stack served the editor with its provider services disabled and through Caddy HTTPS with a trusted local test certificate. Windows Chromium configured and tested the real `qwen2.5:0.5b` model through the private Ollama service, then reopened the same browser-local case after restarting the web container. The model remained in the named volume after restarting Ollama. A proxy error test confirmed that runtime logs omit both standard and app-specific credential headers. Public HTTPS and cloud-provider credentials are part of hosted acceptance.

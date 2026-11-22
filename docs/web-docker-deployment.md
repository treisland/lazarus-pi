# Run the browser companion in Docker

The Linux image serves the editor and its Watson and Research APIs from one Node process. The default Compose configuration publishes the editor on loopback. An HTTPS Compose overlay adds Caddy for a public deployment. Ollama is an optional service on the private Compose network.

## Local preview on Linux or WSL2

Open a shell with Docker Engine and Docker Compose available. From the repository root, build and start the stack.

```sh
docker compose up -d --build --wait
docker compose ps
curl --fail http://127.0.0.1:4173/
```

Open [the local editor](http://127.0.0.1:4173/) from Windows when testing with Ubuntu WSL2. You can use the editor with all provider services disabled. If port 4173 is in use, set `LAZARUS_WEB_PORT` before starting and use that port in the browser and service origin settings.

## Enable provider connections

### Worked example with OpenAI, Brave, and Firecrawl on WSL2

In the folder that contains `compose.yaml`, create a plain-text file named `.env` with these two lines. If you already have a `.env` file, add or update the lines there. You can also set the same variables in your shell before running Docker Compose.

```dotenv
PARITY_WEB_ENABLED=1
PARITY_WEB_ORIGIN=http://127.0.0.1:4173
```

From that folder, run:

```sh
docker compose up -d --build --wait
```

Open [the local editor](http://127.0.0.1:4173/) in your browser and configure your providers. Access tokens are optional for this same-machine setup.

1. In **Case → Settings → Watson configuration**, choose **OpenAI**, enter your OpenAI API key, and choose a model available to your account. Select **Save connection**, then **Test connection**.
2. In **Case → Settings → Research provider settings**, choose **Brave**, enter your Brave API key, and select **Save key** and **Test connection**. Repeat with **Firecrawl** and its own API key.
3. Open a sample case. In **Research → Search**, run a Brave search with **Past 24 hours**, then a Firecrawl search with **Past hour**. Open Watson and ask a question to check that the selected OpenAI model responds.

For a public deployment, add `PARITY_WEB_WATSON_ACCESS_TOKEN` and `PARITY_WEB_RESEARCH_ACCESS_TOKEN` to the `.env` file or your environment. Use two distinct random values and keep any `.env` file containing secrets out of Git. Users enter those access tokens under **Case → Settings → Browser service access**. Each user enters their own provider API keys in the provider settings above. After changing the environment settings, rerun the same Compose command to apply them.

### Runtime settings

Set the exact origin that users will open. For the local preview it is `http://127.0.0.1:4173`. For a hosted deployment it is the public HTTPS origin without a trailing slash. Provide secrets as environment variables or through a private, untracked Compose `--env-file`. The build does not consume these settings.

| Runtime setting | Purpose |
| --- | --- |
| `PARITY_WEB_ENABLED=1` | Enable personal provider connections. |
| `PARITY_WEB_ORIGIN` | Identify the exact origin allowed to submit provider requests. |
| `PARITY_WEB_WATSON_ACCESS_TOKEN` | Authenticate users to the Watson relay. |
| `PARITY_WEB_RESEARCH_ACCESS_TOKEN` | Authenticate users to the Research relay. Generate a different random token from the Watson token. |
| `PARITY_WEB_OLLAMA_URL` | Select the operator-controlled Ollama instance when local model support is enabled. The Compose profile uses `http://ollama:11434`. |
| `PARITY_WEB_AUDIENCE_MEDIA=1` | Enable private briefing exports with Watson service access and explicitly approved audience media with Research service access. Both use temporary container storage. |

Browser Settings are where users configure their individual providers. The relay uses the credential supplied for each operation. For a deployment using operator-managed defaults, the Compose file also forwards the environment variables listed in the [Watson guide](web-watson-deployment.md) and [Research guide](web-research-deployment.md). If both operator-managed services are enabled, use a distinct access token for each one.

Access tokens entered in **Settings → Browser service access** survive a refresh in the same tab. Use the clear buttons there to remove them. Provider settings are saved separately in the browser profile.

To run the optional Ollama service and pull a model:

```sh
export PARITY_WEB_OLLAMA_URL=http://ollama:11434
docker compose --profile ollama up -d --build --wait
docker compose --profile ollama exec ollama ollama pull qwen2.5:0.5b
```

In browser Settings, discover the installed model, select it and test the connection. The Ollama port is available only on the Compose network. The `ollama-models` volume retains downloaded models across restarts.

## Deploy with HTTPS

1. Point a dedicated DNS name at the host. Set `LAZARUS_WEB_SITE` to that name and set the enabled service origins to its public HTTPS origin.
2. Make ports 80 and 443 available to Caddy. If you already have an HTTPS proxy, keep the base Compose stack on loopback and route the whole public origin to the published editor port.
3. Start the proxy overlay. Add `--profile ollama` if using the local model service. Use the same set of Compose files with lifecycle commands such as `ps`, `logs`, and `down`.

```sh
docker compose -f compose.yaml -f compose.https.yaml up -d --build --wait
```

Caddy obtains the public certificate and stores its state in `proxy-data`. The editor and APIs share the HTTPS origin. The overlay checks that every enabled relay uses that exact HTTPS origin and the relay requires its credentials at startup. Set `LAZARUS_WEB_PUBLIC_SITE` to the public host name when running the Node service behind your own proxy to apply the same validation. The supplied proxy omits request headers from its runtime logs. Requests can carry case excerpts or provider credentials, so omit request headers and bodies from any additional reverse-proxy logging. [Caddy runtime logging](https://caddyserver.com/docs/caddyfile/options#log)

If you use another reverse proxy and enable private briefing exports, allow request bodies of up to 76 MiB and allow up to 90 seconds each for upload and rendering.

## Verify and update

- Run `docker compose ps` and check that the web container is healthy. Use `docker compose logs --tail=100 web` when it fails to start. A static page can be healthy with the connected services disabled.
- From a browser at the deployed origin, create a case, test the configured provider and save a result. Repeat with Watson, Research and Ollama as configured. Restart or rebuild the stack and reopen the same browser case. Verify the Ollama model still appears when the optional service is enabled.
- Deploy updates with the same Compose project, flags, and origin. Retain the Ollama and TLS volumes. Cases and personal settings belong to the browser profile. Export cases as project bundles before a profile or origin change.

### Linux deployment validation

The integration check ran on Ubuntu 24.04 under WSL2, Linux x64, with Docker Engine 28.5.2 and Compose v2.40.3. The web image booted as the non-root `node` user with a read-only root filesystem. The stack served the editor with its provider services disabled and through Caddy HTTPS with a trusted local test certificate. Windows Chromium configured and tested the real `qwen2.5:0.5b` model through the private Ollama service, then reopened the same browser-local case after restarting the web container. The model remained in the named volume after restarting Ollama. A proxy error test confirmed that runtime logs omit both standard and app-specific credential headers. Public HTTPS and cloud-provider credentials are part of hosted acceptance.

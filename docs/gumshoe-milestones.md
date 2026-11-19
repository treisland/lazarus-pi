# Gumshoe milestones

1. **Connections** — Configure cloud providers and Ollama, protect API keys, and test structured responses with sample data.
2. **Case assistant** — Add scoped chat, preset actions, cited answers, and local conversation history.
3. **Investigation runner** — Collect supplied text and URLs, optionally use Firecrawl, draft findings, check citations and claims, and show real progress with cancellation.
4. **Review and apply** — Preview evidence and timeline drafts, review excerpts side by side, and apply selected changes through one undoable edit.
5. **Verification and delivery** — Review each milestone, exercise packaged and offline paths, document real-key testing, and push the verified branch.

The alpha uses direct cloud adapters and local Ollama. It keeps external agent delegation, semantic indexing, and hosted monitoring outside the first release.

## Real-provider testing

Open a case, then open **Gumshoe → AI and research connections**.

- **OpenAI or Anthropic** — Select the provider, enter a model ID your account can use, paste the API key, save, and test. Testing sends a short synthetic prompt. Choose the saved provider in the composer before starting a run.
- **Ollama** — Start the Ollama server, select Ollama, and list installed models or enter a model ID. The connection uses loopback and defaults to port 11434. Whether inference stays local depends on the model and server configuration.
- **Firecrawl** — Save a Firecrawl key, add a public link, and enable **Capture links with Firecrawl Cloud** for that run. Only the target URL is sent to the connector. The selected model receives the captured text and included context.

For the Acme workflow, add or select an existing timeline event, add the public advisory link and ask for an update. For a test using pasted notes, mark the destination event private. Review the old and new dates, open the source passages, and use **Apply selected changes**. Undo should restore the old date. The app keeps chat history on this device and can clear it for the case. Run diagnostics are local and omit prompts, URLs, and case text.

`npm run test:gumshoe` uses a loopback model fixture and requires no keys. Cloud API availability and extraction quality can be checked with real keys separately.

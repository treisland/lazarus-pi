# Watson guide

Open **Watson** in an investigation. Use **Chat** to ask questions, **Investigation** to build a board, **Connections** to review relationships, or **Claims** to draft claims and hypotheses. For recurring research, see the [Jobs guide](gumshoe-jobs.md).

Use **Ask Watson** from a source, on selected board cards, in the evidence inspector, or while reviewing a claim. In the Notebook, choose the whole note or select a passage first. Chat shows the attached items and destination model before you send. Saved captures are used directly and uncaptured links are fetched when you submit the question.

## Use saved sources

1. Open **Watson → Evidence → Saved sources**.
2. Search by title or URL, choose a link under **Saved web links**, and click **Add source**. It appears under **Attached sources**, where you can also remove it from the run.
3. Start the workflow you want. Watson fetches up to five distinct public URLs in a run.

You can also select a web link in **Sources** or select a card on the board, then click **Attach selected evidence** in Watson. Use the Evidence tab to review the selected scope, attached sources, and what the configured provider receives.

## Generate an evidence board

For a shortcut from **Sources**, select a saved public web link and choose **Research → Generate board**. Watson attaches the link and runs against the current board. You can also search for **Generate board** in the command palette with **Ctrl+Shift+P**. Choose **Research → Review last Watson run** to return to a draft or claim proposal that still needs review.

Open **Investigation** after choosing your evidence or attaching sources. A research question can steer the results.

| Action | What happens |
| --- | --- |
| **Generate board** | Adds new, citation-checked evidence cards and eligible connections to the current board. The research question is optional. Drafts that need review, including proposed edits to existing records, are available under **Review results**. |
| **Build investigation draft** | Prepares cards, timeline changes, connections, and an optional Notebook briefing. Review the drafts, select the changes you want, and click **Apply selected changes**. |

Generated evidence cards start private and generated links start unverified. Open the cited passages when reviewing the result. One **Undo** reverses the automatic board generation.

## Review connection labels

Watson proposes short directional labels. For a link from Zeus to Hercules, **Father of** makes the relationship clear when the evidence supports it. Watson drops suggestions that only repeat an endpoint card’s title.

For a connection already on the board, use the card’s context menu to open **Connect evidence with Watson**, then choose **Re-evaluate existing**. Review the proposed label and passage before applying it. You can also edit labels in the investigation draft before applying the selected changes.

## Save a claim or hypothesis

1. Open **Watson → Claims** and choose **Draft claims**.
2. Choose **Add to Claims** for a proposal that passes Watson’s checks. If you see **Needs review**, choose **Save as open hypothesis**. Matched passages are attached as context, and the hypothesis includes a follow-up to verify the evidence and assign its role.
3. Choose **Open in Claims** to find the saved item. Open hypotheses appear under **Claims → Hypotheses**.

Changing a card from **Unreviewed** to **Documented** updates the evidence record. Watson checks the proposed claim and its citations separately. Proposals appear in Claims or Hypotheses after you save them.

## Read a partial reply

If the model reaches its output limit, Watson can show the text it received as a **Partial reply** with citations and findings still unverified. Open **Run details** to see token usage. You can retry with a narrower question or a different model.

## Implementation milestones

1. **Connections** — Configure cloud providers and Ollama, protect API keys, and test structured responses with sample data.
2. **Case assistant** — Add scoped chat, preset actions, cited answers, and local conversation history.
3. **Investigation runner** — Collect supplied text and URLs, optionally use Firecrawl, draft findings, check citations and claims, and show real progress with cancellation.
4. **Review and apply** — Preview evidence and timeline drafts, review excerpts side by side, and apply selected changes through one undoable edit.
5. **Verification and delivery** — Review each milestone, exercise packaged and offline paths, document real-key testing, and push the verified branch.

The alpha uses direct cloud adapters and local Ollama. It keeps external agent delegation, semantic indexing, and hosted monitoring outside the first release.

## Real-provider testing

Open a case, then open **Watson → AI and research connections**.

- **OpenAI or Anthropic** — Select the provider, enter a model ID your account can use, paste the API key, save, and test. Testing sends a short synthetic prompt. Choose the saved provider in the composer before starting a run.
- **Ollama** — Start the Ollama server, select Ollama, and list installed models or enter a model ID. The connection uses loopback and defaults to port 11434. Whether inference stays local depends on the model and server configuration.
- **Firecrawl** — Save a Firecrawl key, add a public link, and enable **Capture links with Firecrawl Cloud** for that run. Only the target URL is sent to the connector. The selected model receives the captured text and included context.

For the Acme workflow, add or select an existing timeline event, add the public advisory link and ask for an update. For a test using pasted notes, mark the destination event private. Review the old and new dates, open the source passages, and use **Apply selected changes**. Undo should restore the old date. The app keeps chat history on this device and can clear it for the case. Run diagnostics are local and omit prompts, URLs, and case text.

`npm run test:gumshoe` uses a loopback model fixture and requires no keys. Cloud API availability and extraction quality can be checked with real keys separately.

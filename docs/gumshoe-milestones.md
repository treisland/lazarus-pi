# Watson guide

Watson is the research assistant in Lazarus PI. Ask it to compare evidence, surface gaps in a case, or draft changes you can review. Open **Watson → Guide** or **Help → Watson guide** for the offline introduction. At Case Desk, find it under **Use cases → Review with Watson**.

## Set up your first model

1. Open **Settings** from Case Desk or **Case → Settings…** from the editor. Turn on **Enable Watson AI**, then open **Watson configuration… → Connections**. You can also open connection settings from the gear button in Watson.
2. Choose a provider. For **Ollama**, start the local server, confirm its port, and select **Refresh installed models** to choose a model. For **OpenAI** or **Anthropic**, select a model your account can use and enter the API key.
3. Select **Save connection**, then **Test connection**. The test sends a short synthetic prompt. In an investigation, choose the saved model in the Watson composer.

## Try one question in the Harbor Archive

1. Open **Explore sample case** from Case Desk. On the **Harbor investigation** board, click **A reported open gate**, then Shift-click **The register says 9:32**. Open **Details** and choose **Ask Watson about 2 cards**.
2. Open the **Context** pill beside the question box. Check the attachments and the selected model. Remove any material you want to keep out of the request.
3. Ask *Where do these accounts disagree about the east gate, and what would help resolve the discrepancy?*
4. Check the answer against both cards and follow their citations to the original passages. The register records a 9:32 PM closure. The witness recalls the gate still open around 9:45 PM. Keep the discrepancy open until you have evidence that resolves it.

Use **Chat** for questions, **Investigation** to build a board, **Connections** to review relationships, or **Claims** to draft claims and hypotheses. Use **Review drafts** to check proposed changes before applying them. For recurring research, see the [Jobs guide](gumshoe-jobs.md).

Use **Ask Watson** from a source, on selected board cards, in the evidence inspector, or while reviewing a claim. In the Notebook, choose the whole note or select a passage first. In **Research → Review**, select a **Captured version**, then choose **More actions → Ask Watson** to attach that snapshot. Chat shows the attached items and destination model before you send. Saved captures are used directly and uncaptured links are fetched when you submit the question. [Research workspace](research-workspace.md)

## Ask about an item

| Entry point | What Chat attaches |
| --- | --- |
| **Sources** or a web source preview | The saved capture if available. An uncaptured link displays **Will fetch on send**. |
| **Evidence** or a board card | The selected records and eligible cited web sources. You can remove source attachments individually. |
| **Notebook** | The whole note or the highlighted text, depending on which action you choose. |
| **Claims** | The claim and eligible linked evidence, with supporting and contradicting items labeled in the attachment list. |

The contextual action opens Chat and focuses the question field. It preserves the visible conversation and sets the scope to the items you chose. Review the attachment list before sending. When the context changes, you can choose **Include previous exchange** to carry it forward. Private notes and evidence are labeled, and the model selector shows where the request goes. A long note attachment shows when it is limited to the first 10,000 characters.

## Revisit a chat

Open the **Chat History** tab in Watson to search the current case’s conversations. Hover over an icon or focus it with the keyboard to see its label. Choose **New chat** for a separate conversation. Use a chat’s menu to rename it, move it to **Archived**, restore it, or delete it after confirming.

When you reopen a chat, its answers keep their original citations and capture references where available. Review the composer’s current context before continuing. Saved chats are stored in the case and included in full case backups. Deleting a chat leaves any evidence, notes, and sources you already saved to the case.

If this device has chat history from an earlier version of Lazarus PI, **Import previous chats** lets you bring it into the current case.

## Generate a briefing

Choose **Generate briefing** on a Watson answer and review the selected model before choosing **Generate draft**. Watson sends the question, answer, and cited excerpts in a second request to structure the slides and write separate narration. Review the draft against its original citations before choosing **Save briefing**. **Play briefing** gives you a quick walkthrough from the existing answer.

The opening cover shows the briefing title and optional subtitle. Choose **Full screen** to present it, then **Start briefing** to advance into the findings. Turn on **Voice** for narration and use **CC** to show or hide its captions. **Save briefing** stores the title, subtitle, and briefing in the case. Reopen it from the **Briefings** tab.

### Set the soundtrack

Open **Watson settings → Soundtrack**. Set **Soundtrack source** to **Built-in instrumental**, **Local audio file**, or **Silence**. For a local track, choose **Choose local audio…** and select an MP3 up to 25 MB. **Preview soundtrack** lets you check the track before playback. **Loop soundtrack**, **Master volume**, **Narration volume**, and **Music volume** apply to Watson briefings on this device. The music plays more quietly during narration. Use **Music** in the individual briefing to turn its soundtrack on or off.

### Download a briefing

Use **Download** in the briefing player to write a separate file outside the case.

| Format | When it is available |
| --- | --- |
| **Download offline briefing (HTML)** | Available before narration is ready. It includes narration and caption downloads when the complete narration is ready. |
| **Download narration (MP3)** | Play the whole briefing with **Voice** enabled and the same voice throughout. The file contains the narration. |
| **Download captions (WebVTT)** | Also requires complete narration. The file contains timed captions for that narration. |

Narration downloads support up to 32 slides and 10 minutes of audio. If the narration clips are no longer available, play the complete briefing again. To include your imported MP3 in the HTML, select **Include imported soundtrack in HTML** and confirm **Include soundtrack**. The file may include private case material. Check the slides and citations before sharing.

## Speak replies

**Play answer** plays one reply. Turn on **Speak replies** beside **Ask Watson** to generate and play audio when new Chat replies finish. It starts off. Configure the ElevenLabs key and voice under **Watson → Settings → Voice**. On first use, **Allow ElevenLabs** appears inline. Watson sends the reply text to ElevenLabs Cloud for speech generation, and that text can include case details.

Permission stays on this device across cases and restarts. Use **Revoke ElevenLabs permission** in Voice settings to withdraw it. Turning **Speak replies** off stops playback and cancels pending generation. A generated clip offers **Save audio to Notebook** and **Export MP3**.

## Add and review context

Select the records you want on the board or in **Sources**, **Evidence**, or **Notebook**, then choose **Add to Watson context**. This adds them to the current question draft. You can also use **Add** in Watson to search for items while staying in Chat.

The **Context** pill summarizes the attachments and links that will fetch. Open it to review or remove items and change the scope. Source titles and domains help distinguish links with similar names. Watson uses saved captures where available and fetches up to five distinct public URLs when you send. A local source added from the list contributes its title and available metadata. Add a passage from its preview when you want Watson to read specific text.

**Attached only** limits the case context to the items you add. **This board**, **Sources**, **Evidence**, **Notebook**, and **Entire case** let Watson draw on more of the investigation. Your attachments stay included when you change scope. Check the included and omitted counts before sending a broad request. Wider scopes exclude private material by default. Check the Context pill and the model selector before sending any private material you deliberately include.

## Extract cited evidence from a source

1. Open a saved source preview and choose **Extract evidence with Watson**. Use the capture version or PDF page controls first to choose the text to extract from. Extraction supports saved web versions, saved Research captures and transcripts, local text files, and the text of the current PDF page.
2. In **Source context**, check the snapshot and **Model**. Expand **View text Watson will receive** to inspect the exact text, up to the first 10,000 characters. The request uses this text. The source URL is kept for local attribution, and Watson does not fetch the page or include other case material. Choose **Extract evidence** to send the request.
3. Review **Quotes**, **People**, **Locations**, and **Events**. Each proposal shows the cited passage. Events without an explicitly supported date stay undated. Select the rows to add, and use **Link to existing evidence** when an eligible matching person or location already exists.
4. Choose **Add to Evidence**. Check **Place on current board** to place the evidence on the board as part of the same operation. One Undo reverses the applied selection.

## Generate an evidence board

For a shortcut from **Sources**, select a saved public web link and choose **Research → Draft board**. Watson attaches the link and prepares a board preview. You can also search for **Draft board** in the command palette with **Ctrl+Shift+P**. Choose **Research → Review last Watson run** to return to a draft or claim proposal that still needs review.

Open **Investigation** after choosing your evidence or attaching sources. A research question can steer the results.

| Action | What happens |
| --- | --- |
| **Draft** in Investigation, or **Draft board** in the command palette | Prepares a reviewable board from the supplied context. Add an optional brief to guide Watson. In **Review results**, choose a destination and which cards, timeline changes, connections, or Notebook briefing to apply. |

Generated evidence cards start private and generated links start unverified. Open the cited passages when reviewing the result. One **Undo** reverses the applied changes.

You can keep working in the case while Watson drafts. The Watson button shows the run state even when the panel is closed. **Cancel draft** stops the run. When it finishes, open **Review results** from another board in the same case. Review shows the board that started the draft and lets you choose where to apply it.

Switching to another case cancels an in-progress run. Completed drafts for recently opened saved cases remain available during the current app session when you return to the same case folder.

### Review in Watson Drafts

Choose **Review results** after an investigation or board generation run. You can reopen the page from **Review drafts → Investigation draft** in the Watson header. **Watson Drafts** fills the workspace. Open an item in **Draft queue** to see its **Draft details** and **Supporting sources** side by side. Expand **Board preview and options** to see the proposed placements and choices for the current run. **Back to Watson** returns to the investigation panel.

Opening a draft shows its details. Staging a corrected draft or open question makes it eligible to apply. Check its box to select it, then choose **Apply selected changes** to save the checked changes to the case. The other drafts stay queued. If a supporting source has changed, Watson flags the affected proposal so you can review the source and run **Draft** again.

Click an applied question’s title in the confirmation to open that exact record in Evidence. For other applied drafts, choose **View evidence**. Use **Back** to return to the draft review.

Watson Drafts holds the current Watson investigation run. **Research → Review** is the case queue for captures and proposals from research jobs. [Research workspace](research-workspace.md)

### Resolve a blocked investigation draft

1. In **Watson Drafts**, open a **Needs review** item in the queue and read its reason. Edit the **Draft title** or **Draft text** as needed. In **Supporting sources**, choose a replacement passage or use **Find text in sources → Find passage** to locate one. Read the exact excerpt before confirming.
2. For an event, use **Save as** to choose **New timeline event** or an eligible existing event. Set **Event date** and **Date certainty** from the selected passage. A new event can have an unknown date. Updating an existing event requires a complete date from an independent source passage.
3. Choose **Mark ready to add** to stage the corrected draft. When the evidence remains inconclusive, choose **Stage as open question** to queue a question without an event date or timeline update. Choose **Dismiss draft** to remove it and any proposed connections that depend on it.
4. Select the changes to apply and choose **Apply selected changes**. The other drafts stay in the review queue for the current run.

## Review connection labels

Watson proposes short directional labels. For a link from Zeus to Hercules, **Father of** makes the relationship clear when the evidence supports it. Watson drops suggestions that only repeat an endpoint card’s title.

For a connection already on the board, use the card’s context menu to open **Connect evidence with Watson**, then choose **Re-evaluate existing**. Review the proposed label and passage before applying it. You can also edit labels in the investigation draft before applying the selected changes.

## Save a claim or hypothesis

1. Open **Watson → Claims** and choose **Draft claims**.
2. Choose **Add to Claims** for a proposal that passes Watson’s checks. If you see **Needs review**, choose **Save as open hypothesis**. Matched passages are attached as context, and the hypothesis includes a follow-up to verify the evidence and assign its role.
3. Choose **Open in Claims** to find the saved item. Open hypotheses appear under **Claims → Hypotheses**.

Changing a card from **Unreviewed** to **Documented** updates the evidence record. Watson checks the proposed claim and its citations separately. Proposals appear in Claims or Hypotheses after you save them.

## Read a partial reply

If the model reaches its output limit, Watson can show the text it received as a **Partial reply** with citations and findings still unverified. Open **Run details** to see token usage. Choose **Retry with a shorter answer** to keep the prompt and request a concise reply, or **Switch model** to change the model before sending again.

## Implementation milestones

1. **Connections** — Configure cloud providers and Ollama, protect API keys, and test structured responses with sample data.
2. **Case assistant** — Add scoped chat, preset actions, cited answers, and local conversation history.
3. **Investigation runner** — Collect supplied text and URLs, optionally use Firecrawl, draft findings, check citations and claims, and show real progress with cancellation.
4. **Review and apply** — Preview evidence and timeline drafts, review excerpts side by side, and apply selected changes through one undoable edit.
5. **Verification and delivery** — Review each milestone, exercise packaged and offline paths, document real-key testing, and push the verified branch.

The alpha uses direct cloud adapters and local Ollama. It keeps external agent delegation, semantic indexing, and hosted monitoring outside the first release.

## Real-provider testing

Open a case, then open **Watson → Settings → Connections**.

- **OpenAI or Anthropic** — Select the provider, enter a model ID your account can use, paste the API key, save, and test. Testing sends a short synthetic prompt. Choose the saved provider in the composer before starting a run.
- **Ollama** — Start the Ollama server, select Ollama, and list installed models or enter a model ID. The connection uses loopback and defaults to port 11434. Whether inference stays local depends on the model and server configuration.
- **Firecrawl** — Save a Firecrawl key, add a public link, and enable **Capture links with Firecrawl Cloud** for that run. Only the target URL is sent to the connector. The selected model receives the captured text and included context.

For the Acme workflow, add or select an existing timeline event, add the public advisory link and ask for an update. For a test using pasted notes, mark the destination event private. Review the old and new dates, open the source passages, and use **Apply selected changes**. Undo should restore the old date. The app keeps chat history on this device and can clear it for the case. Run diagnostics are local and omit prompts, URLs, and case text.

`npm run test:gumshoe` uses a loopback model fixture and requires no keys. Cloud API availability and extraction quality can be checked with real keys separately.

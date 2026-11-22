# Lazarus PI use cases

Use the fictional Harbor Archive to practice these workflows. At Case Desk, select **Explore sample case** for a writable local copy or **Start guided tour** for shortcuts to the main workspaces. The tour also lives under **Help → Feature tour**, and **Help → Use cases** opens the offline reference.

## Trace a finding back to its source

1. Open **Sources** and add the original file or a saved web link. Use **Fetch page** for a saved web page you want to capture.
2. Open the source preview and capture a passage or timestamp as evidence. On a board, use **Choose existing asset…** to reuse the saved material where it is needed.
3. Open the evidence in **Details** and follow a citation to check its context. Use Source Library backlinks to find other evidence and claims that use the same source.

The result is a finding you can verify from the board and a source you can reuse across the case. [Source Library](source-library.md) · [Evidence dossier](evidence-dossier.md)

For a saved capture, transcript, local text file, or PDF page, choose **Extract evidence with Watson** in the preview to propose quotes, people, locations, and events. Check the text and selected model before running extraction, then review the cited passages and choose which proposals to add to **Evidence**. [Extract cited evidence](gumshoe-milestones.md#extract-cited-evidence-from-a-source)

## Reconstruct an event or compare accounts

1. In **Boards**, add people, events, and other evidence. Date the events when the source supports a date.
2. Use **Connect** to show relationships. Open **Claims** or **Relationships** to attach citations and record certainty for a shared claim.
3. Compare dated evidence in **Timeline**. Keep working questions and follow-up tasks in **Notebook**. Promote excerpts to board evidence when they become part of the investigation.

Try comparing the competing relationships in the Harbor sample, then inspect the citations for a disputed claim. [Timeline and relationships](timeline-and-relationship-workspaces.md) · [Notebook and voice notes](notebook-and-voice-notes.md)

To organize the case during review, tag an evidence record across its boards, tag a single card for a board-specific task, or filter by a field such as **Investigation role**. [Classifying evidence and sources](classifying-evidence.md)

## Ask Watson to review evidence

1. Open **Settings** from Case Desk or **Case → Settings…** from the editor. Turn on **Enable Watson AI**, then open **Watson configuration… → Connections**.
2. Choose **Ollama**, **OpenAI**, or **Anthropic**. For Ollama, set the local port, refresh installed models, and choose a model. For a cloud provider, enter the provider key and choose a model or supply its ID. Select **Save connection**, then **Test connection**.
3. Use **Add to Watson context** from the board, Sources, Evidence, or Notebook. In Watson Chat, open **Context** to review attachments, links to fetch, and scope. Check the destination model before sending.
4. Follow citations in the answer. When Watson proposes changes, open **Review drafts** and choose which cards, connections, or claims to apply.

Use **Research provider settings…** in **Settings** for Firecrawl and Brave Search. In Watson settings, **Voice** configures optional ElevenLabs playback, and **Personality** and **Appearance** change how Watson replies. When you use a cloud model, the selected provider receives the context shown in the request. [Watson guide](gumshoe-milestones.md)

## Monitor public sources and review changes

1. In **Research → Search**, enter a query and select an available provider. Use **Save to Sources** for a result or **Monitor this search** to check the query again while the case is open.
2. In **Jobs**, select the monitor to inspect its latest outcome. Open its review queue from the job or latest run.
3. Compare captures in **Review**, then choose **Save to Sources** or **Mark reviewed**. From a save confirmation, choose **View source**, then select a passage and choose **Create cited evidence on current board**. Use **Fetch article text** when a short public capture needs more context or **Attach to existing evidence** when it belongs with a finding already in the case.

Search, capture-only monitoring, and review are available without Watson. [Research workspace](research-workspace.md)

## Present findings and share a copy

1. Open **Story** and choose **Add step** for a presenter cue or **Save board view** for a snapshot of the board layout.
2. Check the included evidence and media approvals in the audience preview. Rehearse with **Next cue**, then select **Present** for live delivery or **Story → Export audience story…** for a standalone audience file.
3. Use **Case → Backup & share…** when the recipient needs a complete research bundle. Review the destination before sharing because the bundle includes private material.

Try the Harbor sample’s existing Story rundown to see how evidence appears as you advance. [Expanded sample](expanded-sample.md) · [Presentation media](presentation-media.md)

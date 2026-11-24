# Lazarus PI

![Lazarus PI magnifying glass and wordmark](docs/lazarus-pi-logo.png)

Lazarus PI is a local-first app for visual investigations and storytelling, available as a Windows desktop app or a self-hosted browser companion. Build evidence boards, trace claims back to sources, and turn your research into a story you can present or export offline.

**1.0.0-alpha.28 · Windows x64 and browser**

![Lazarus PI Family board showing one branching connection from Mom and Dad to Son and Daughter, labeled Parent of and Child of](docs/screenshots/branching-family.png)

## Get started

**In a browser.** Use your team's deployment or run the companion with Docker Compose on Linux or WSL2. The editor runs in the browser without a client install. Watson, live web search, and public-site crawling require the browser service to be enabled. [Docker deployment guide](docs/web-docker-deployment.md)

**From source.** Install Node.js 22.13 or newer, then run these commands in PowerShell. Cloning the private repository and installing dependencies require internet access. The sample and ordinary research workflows run offline.

```powershell
git clone https://github.com/treisland/lazarus-pi.git
cd lazarus-pi
npm ci
node node_modules/electron/install.js
npm start
```

At **Case Desk**, choose **Start guided tour** for a clickable overview or **Explore sample case** to open a writable copy of the fictional Harbor investigation. Choose **New investigation** or **Open investigation…** to work with your own files. Both Case Desk and the editor offer the offline **Use cases** guide. [Use cases](docs/use-cases.md) · [Sample guide](docs/expanded-sample.md)

Open **Settings** from Case Desk or the editor’s **Case** menu to manage startup, display and motion, and Watson connections. In an investigation, open **Watson → Guide** for the offline quick-start. [Watson guide](docs/gumshoe-milestones.md) · [UI and UX style guide](docs/ui-ux-style-guide.md)

![Case Desk start screen with New investigation, Open project, and Explore sample case choices](docs/screenshots/case-desk.png)

## What's new

**New in alpha.28.** Optimize connection paths, mark evidence from Boards, Evidence, or Sources, and use a sticky action bar in Notebook. Press `?` to see keyboard shortcuts.

**Added in alpha.27.** Turn on black-and-white evidence media, inspect an item in original color, or customize group colors across a board. [Workspace appearance](docs/workspace-appearance.md)

**Added in alpha.26.** Browse nested board groups, jump between ranks, and follow connections with optional audio cues. Try the three-rank crew and cross-group roster in The Harbor Archive. [Ranked board navigation](docs/ranked-board-navigation.md)

**Added in alpha.25.** Docker enables Watson and Research by default. Users can enter their own provider keys, and operators can require a separate relay token for either service. [Docker deployment guide](docs/web-docker-deployment.md)

**Added in alpha.24.** See Watson and research watch alerts from the workspace bell. Find investigation actions in the Case menu, and start presentations from Story.

**Added in alpha.23.** Navigation, Details, and Watson animate with Reduce motion support. Press D to toggle Details on the board and other investigation pages with a Details pane.

**Added in alpha.22.** Choose and preview background tracks, mix office ambience and effects, or mute desk audio from the toolbar. Press D on the board to toggle Details. Section boundaries expand as member cards move outside them. [Desk audio](docs/desk-audio.md)

**Added in alpha.21.** Toggle card-type accents for a board, or apply the theme to every card and undo it in one step. Start open-source research from a case item, preview the exact request, and run, save, or schedule it for review. Both features are available on desktop and web. [Card colors](docs/workspace-appearance.md#board-card-colors) · [Open-source research](docs/gumshoe-jobs.md#follow-a-lead-from-a-case-item)

**Gumshoe is now Watson.** Use **Ask Watson** from a saved web source, evidence card, card selection, claim, or Notebook passage. Review the removable attachments and destination model before sending a question. The redesigned Chat panel keeps long source titles within the composer and puts **Speak replies** beside **Ask Watson**. [Watson guide](docs/gumshoe-milestones.md)

**Capture sources for reuse.** Fetch individual pages or use **Fetch all** to refresh saved web links. Grid and List show progress, failures, and the last successful fetch. Watson can use the saved text and cite captured excerpts directly. [Source Library](docs/source-library.md#capture-web-pages)

**Review generated boards before applying.** Watson previews the proposed cards and connections, with an option to create a separate board or add to the current one. The **Review drafts** menu brings pending results into reach. [Generate an evidence board](docs/gumshoe-milestones.md#generate-an-evidence-board)

**Tidy and navigate boards.** Choose a spacing preset and preview card spacing, pin positions, and connection routes together with **Optimize connections**. Use **Ctrl+A** to select visible board cards and the mouse wheel to zoom toward the pointer. [Board controls](docs/direct-board-actions.md#board-spacing-and-connection-optimization)

## Feature list

This inventory follows `main`. The browser companion shares the editor and stores cases in the current browser profile and site origin. Watson and live Research use the optional browser service. Desktop uses local case folders. [Browser deployment](docs/web-deployment.md) · [Docker and provider setup](docs/web-docker-deployment.md)

### Case Desk and workspace

- Create, reopen, or resume investigations. Browse recent cases, search and filter, pin cases, group them into collections, and choose covers. Explore the guided tour or editable Harbor sample. [Case Desk](docs/case-desk-start-screen.md)
- Work in recoverable drafts, save a separate copy, restore a previous save, and import or export research bundles with attachments. Transfer portable bundles between desktop and browser. [Case management](docs/case-desk-clarity.md) · [Schema and migration policy](docs/schema-policy.md)
- Navigate through menus, the command palette, global search, bookmarks, and evidence backlinks. Use quick notes, Focus mode, interface zoom, reduced motion, and workspace layouts. Find platform-specific bindings under **Help → Keyboard shortcuts**. [Workspace layout](docs/workspace-layout.md) · [Evidence navigation](docs/evidence-navigation.md) · [Browser shortcuts](docs/web-deployment.md#keyboard-shortcuts-in-the-browser)
- Choose light, dark, or system appearance with themes, accent colors, card treatments, canvas patterns, and adjustable intensity. [Workspace appearance](docs/workspace-appearance.md)

### Evidence boards and connections

- Open **Browse hierarchy** to drill into groups, navigate ranked cards, and follow connections with optional sound cues. [Ranked board navigation](docs/ranked-board-navigation.md)
- Create typed evidence cards or bring content in by paste, drag and drop, or import. Reuse the same evidence on multiple boards and give each placement its own position, size, and appearance. Duplicate boards and move or group cards with multi-selection. [Board intake](docs/board-intake.md) · [Board actions](docs/direct-board-actions.md)
- Organize boards into folders and sections. Use the evidence tray, tags, filters, stacking, bookmarks, layout presets, spacing, zoom to fit, and undo or redo. [Workspace filters](docs/workspace-filters.md) · [Board actions](docs/direct-board-actions.md)
- Customize card typography, visible fields, status styles, and board defaults. Toggle color accents by type, override an individual accent, or apply the theme to all cards. [Card typography](docs/card-typography.md) · [Board card colors](docs/workspace-appearance.md#board-card-colors)
- Connect evidence with directional or branching links, endpoint labels, junctions, free endpoints, and pins on image details. Edit routes and styles, optimize routing, and create or edit relationships in bulk. [Connectors](docs/connectors.md) · [Connection editing](docs/connection-editing.md) · [Connection workbench](docs/connection-workbench.md)

### Evidence, people, claims, and timelines

- Browse evidence in Grid or List and open dossiers for details, attachments, citations, and backlinks. Use tags, custom fields, privacy, and archive or restore. [Evidence dossier](docs/evidence-dossier.md) · [Evidence classification](docs/classifying-evidence.md)
- Build profiles for people and other entities with portraits, linked evidence, sourced statements, and relationship views. Explore hierarchies and networks from the same case records. [People workspaces](docs/people-workspaces.md) · [Image and entity cards](docs/image-entity-cards.md)
- Record dated and undated events, link related records, and review chronology. Track shared claims, certainty, and supporting or contradicting evidence. Review open hypotheses and maintain claim identity across board appearances. [Timeline and relationship workspaces](docs/timeline-and-relationship-workspaces.md) · [Hypothesis review](docs/hypothesis-review.md)

### Sources, media, and Notebook

- Import or link sources in Source Library, inspect metadata and assessments, find backlinks, and relink missing originals where supported. Preview PDFs, text, images, audio, and video. Use page, excerpt, or timestamp citations. [Source Library](docs/source-library.md) · [Media viewer](docs/media-viewer.md)
- Capture public pages individually or in batches, cancel captures, and review saved versions. Use YouTube link previews and supported transcript jobs. Fit, crop, or reposition media on cards and manage attachments. [Source capture](docs/source-library.md#capture-web-pages) · [Research Jobs](docs/gumshoe-jobs.md) · [Media fit](docs/media-fit.md)
- Write searchable Notebook notes with formatting, checklists, links, and evidence or source anchors. Pin and archive notes, turn a note into evidence, and navigate back to cited excerpts. [Notebook](docs/notebook-and-voice-notes.md)
- Record private voice notes with microphone permission, or import audio and TXT, SRT, or VTT transcripts. Use waveforms, markers, and timestamped excerpts on supported media. [Audio and person evidence](docs/audio-and-person-evidence.md) · [Notebook and voice notes](docs/notebook-and-voice-notes.md)

### Research Search, Jobs, and Review

- Search Brave Web or News and Firecrawl Web with provider-supported date windows and domain filters. Reopen recent searches, open originals, capture pages, or save results to Sources and Jobs. [Research workspace](docs/research-workspace.md)
- Start open-source research from a card, evidence item, source, public link, or selection. Refine and save the exact query, or approve a bounded crawl on one public site. Reopen the search from the originating item. [Follow a lead](docs/gumshoe-jobs.md#follow-a-lead-from-a-case-item)
- Run capture-only or Watson-assisted Jobs for RSS or Atom feeds, public pages, search results, saved sources, supplied text, case evidence, or supported transcripts. Schedule recurring checks while the case is open, inspect run history and versions, and approve findings before saving or attaching evidence. Browser Jobs require **Allow in this tab** for recurring runs. [Research Jobs](docs/gumshoe-jobs.md) · [Public-source watches](docs/research-watches.md)

### Watson

- Configure Ollama, OpenAI, or Anthropic and choose a model. Ask from board selections, claims, sources, Notebook, or Research findings. Review attachments and destination before sending, cancel a response, and revisit cited exchanges in case Chat History. [Watson guide](docs/gumshoe-milestones.md) · [Browser Watson](docs/web-watson.md)
- Extract cited people, places, events, or quotes from source material. Generate evidence boards, connection labels, or investigation drafts, then review and selectively apply proposed changes. [Watson extraction and drafts](docs/gumshoe-milestones.md#extract-cited-evidence-from-a-source)
- Generate and reopen cited briefings with narration, captions, and an optional soundtrack. With ElevenLabs configured, speak replies, save generated audio to Notebook, or export MP3. Download supported briefing formats for offline use. [Briefings and speech](docs/gumshoe-milestones.md#generate-a-briefing)

### Story and presentation

- Arrange chapters and saved views with independent framing, layout, typography, and reveal order. Preview the audience view and present evidence with covers, presenter cards, approved media, and narration. [Presentation media](docs/presentation-media.md)
- Export a standalone offline HTML story for an audience. Export a separate research bundle when the recipient needs the editable investigation and its attachments. [Presentation media](docs/presentation-media.md) · [Portable research bundles](docs/web-deployment.md#bundle-limits)

![Story workspace preview with revealed evidence from the fictional Harbor investigation](docs/screenshots/story.png)

## Build the Windows portable app

```powershell
npm run check
npm run package
npm run check:packaged
```

Launch `release/Lazarus PI-win32-x64/Lazarus PI.exe` with the entire folder intact. The Windows x64 build is unsigned and includes the media renderer. [Third-party notices](THIRD_PARTY_NOTICES.md) · [FFmpeg build provenance](licenses/ffmpeg-provenance.json)

## Project files and alpha scope

Lazarus PI supports a no-install browser deployment on Linux with Docker Compose, including Ubuntu under WSL2. Use loopback HTTP on the host or an HTTPS reverse proxy for access from other devices. Cases and personal provider settings are stored in each browser profile, and research bundles transfer between the browser and Windows apps. Enable the server relay to use Watson and Research with your own provider keys. [Docker deployment guide](docs/web-docker-deployment.md) · [Web build and testing](docs/web-deployment.md)

Projects and recovery copies live locally. New and sample investigations start as recoverable drafts. **Save** lets you choose a permanent project folder. When upgrading schema 1 or 2 projects, keep a separate backup and open the copy in this build. [Schema and migration policy](docs/schema-policy.md)

This alpha targets Windows x64. Signed installers, automatic updates, CI and release automation, other operating systems, and hosted sync or collaboration remain future work. Public-source watches need a network connection and run only while the investigation is open. [Roadmap](docs/roadmap.md) · [Architecture](docs/architecture.md) · [Manual verification](docs/manual-test-roadmap.md)

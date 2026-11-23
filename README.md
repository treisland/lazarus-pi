# Lazarus PI

![Lazarus PI magnifying glass and wordmark](docs/lazarus-pi-logo.png)

Lazarus PI is a local-first Windows app for visual investigations and storytelling. Build evidence boards, trace claims back to sources, and turn your research into a story you can present or export offline.

**1.0.0-alpha.19 · Windows x64 and browser**

![Lazarus PI Family board showing one branching connection from Mom and Dad to Son and Daughter, labeled Parent of and Child of](docs/screenshots/branching-family.png)

## Get started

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

## New in this alpha

**Gumshoe is now Watson.** Use **Ask Watson** from a saved web source, evidence card, card selection, claim, or Notebook passage. Review the removable attachments and destination model before sending a question. The redesigned Chat panel keeps long source titles within the composer and puts **Speak replies** beside **Ask Watson**. [Watson guide](docs/gumshoe-milestones.md)

**Capture sources for reuse.** Fetch individual pages or use **Fetch all** to refresh saved web links. Grid and List show progress, failures, and the last successful fetch. Watson can use the saved text and cite captured excerpts directly. [Source Library](docs/source-library.md#capture-web-pages)

**Review generated boards before applying.** Watson previews the proposed cards and connections, with an option to create a separate board or add to the current one. The **Review drafts** menu brings pending results into reach. [Generate an evidence board](docs/gumshoe-milestones.md#generate-an-evidence-board)

**Tidy and navigate boards.** Choose a spacing preset and preview connection routing or small card moves with **Optimize connections**. Use **Ctrl+A** to select visible board cards and the mouse wheel to zoom toward the pointer. [Board controls](docs/direct-board-actions.md#board-spacing-and-connection-optimization)

## What you can do

- **Find commands from any workspace.** Use the Case, Edit, View, Board, Research, Story, and Help menus, or press **Ctrl+Shift+P** to search the command palette. If a command is unavailable, its menu entry explains what it needs.

- **Work with Watson.** Ask questions about saved sources, generate cited evidence boards, review connections, and save open hypotheses. [Watson guide](docs/gumshoe-milestones.md) · [Jobs guide](docs/gumshoe-jobs.md)
- **Find and monitor sources.** Open Research to search Brave or Firecrawl, schedule capture jobs while a case is open, and review changed sources one at a time. [Research workspace](docs/research-workspace.md)

- **Build evidence boards.** Reuse evidence across boards and organize it with tags, bookmarks, folders, sections, and timelines. Use branching connections, manual routing, and labels at either end.
- **Track shared claims.** Connect people and entities, record certainty for each claim, attach citations, and use one board connection to display multiple claims. Choose whether deleting a board display affects the shared claims.
- **Work with sources.** Preview PDFs, text, images, audio, and video. Capture cited excerpts and timestamped notes. Record private voice notes or configure public-source watches that run while the app and project are open.
- **Present a story.** Save independent layouts, reveal evidence in order, and preview the audience view. Approve media for presentation or export a standalone HTML story. Keep complete research backups in a separate project bundle.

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

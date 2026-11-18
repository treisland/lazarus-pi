# True Holmes

Local-first visual research and storytelling. Windows x64 candidate **1.0.0-alpha.2**.

## Run locally

```powershell
git fetch origin
git switch codex/roadmap-local-implementation
git pull --ff-only
npm ci
node node_modules/electron/install.js
npm run demo
npm start
```

For a new checkout, clone `treisland/true-holmes` first. Node.js 22.13 or newer is required. The private repository and dependency installation require network access; ordinary local research works offline.

The app starts at **Case Desk**. Choose **New investigation**, **Open project**, or **Explore sample case**. The sample opens a rich independent writable copy with local illustrations, PDF/text, synthetic audio, cited evidence, competing shared claims, Timeline events and a three-scene story. Open **Notebook → Start here · feature tour** for the walkthrough, or see the [sample guide](docs/expanded-sample.md). New and Sample start as recoverable local drafts, and Save lets you choose a project folder. Return to Case Desk from the project menu. Reopening the last investigation on launch is opt-in.

`npm run demo` prints a fresh `release/demo/Harbor-<UUID>` folder. Choose Open project on Case Desk or in the project menu. The fictional investigation contains generated illustrations, a playable calibration tone, selectable PDF/text, caption cues, shared evidence, people relationships and story views. This is the same expanded sample available directly from Case Desk. Its watch is paused and media starts unapproved. Follow the [manual walkthrough](docs/manual-test-roadmap.md).

## Research and present

- Resume investigations from Case Desk with saved workspace context and actual board previews. Search, pin or remove recent entries; locate missing folders and explicitly recover drafts. Removing a recent entry preserves its project files.
- Reuse canonical evidence across independent boards. Organize collapsible sections, nested folders, bookmarks and dated-event timelines.
- Connect evidence with accurate attached endpoints, draggable reconnection, shared junctions, image/PDF detail pins, manual bends and bounded automatic routing. Set board line/pin defaults with per-property overrides, optional Pins & Yarn and a legend. Legacy loose connections remain repairable.
- Manage project tags with chips, autocomplete, bulk edits, merge/archive and explicit board/project filters.
- Create people/organization/location profiles with portraits, aliases, private notes, supporting evidence and cited confirmed/unverified relationships. Switch between freeform and cycle-safe hierarchy layouts.
- Preview local images, recordings, video, selectable PDF pages and text. Create cited excerpts, follow exact page/timestamp citations, and navigate source backlinks.
- Search, pin and archive individual private Markdown notes. Take contextual notes in a docked editor, record private voice clips, follow source timestamps and place linked private excerpts on the board.
- Browse the Source Library in a wrapping thumbnail grid or list with search, filters, missing-file relinking and destination-aware Add to board. Edit selected evidence in a resizable Evidence Dossier.
- Inspect audio waveforms, add markers, import TXT/SRT/VTT transcripts, record microphone audio and prepare narration. Capture explicitly asks for microphone permission and stops on cancellation.
- Save independent story layouts and connector geometry. Organize chapters, framing, card/section reveals, order, highlights and cut/fade/slide/zoom transitions.
- Explicitly approve media after reviewing its contents. Audience images become PNG; audio/video are re-encoded as WAV/WebM. Content-bound approvals exclude private research and original metadata.
- Present in a separate window or export a standalone offline audience HTML player. Complete research bundles are separate and include private content and original sources.
- Configure public RSS/Atom or selected-page watches. Review deduplicated findings and old/new excerpts before accepting cited evidence. Scheduling, alerts and digest run locally while the app and project are open.

## Upgrade existing investigations

Schema 1/2 projects and bundles migrate to schema 3, preserving evidence, placement and source identities. The first upgraded save retains `legacy-v1.json` or `legacy-v2.json`, plus normal recovery. Older builds cannot read schema 3. Keep a separate investigation copy before upgrading. See [schema policy](docs/schema-policy.md).

Unsaved imports and new/sample investigations use recoverable drafts. Case Desk shows available recovery choices; it does not silently replace a saved investigation. Explicit Save chooses a folder. Projects contain `project.json`, `assets/`, recovery/original-format backups and a lock while open. Linked-file grants remain in the local app profile.

## Verify and build

```powershell
npm run check
npm run package
npm run check:packaged
```

Case Desk targeted local verification currently passes **9 catalog/domain checks and 9 Electron journeys**. Its manual acceptance and the final combined/package gate remain pending; these targeted results do not establish a new packaged-build pass.

Run `release/True Holmes-win32-x64/True Holmes.exe` with its entire folder intact. This is an unsigned portable application. Packaging records source/build provenance and hashes the actual application archive and media renderer. Packaged verification exercises that artifact.

The bundled FFmpeg renderer requires no system installation. Its licenses and exact build provenance are included in [third-party notices](THIRD_PARTY_NOTICES.md) and [licenses](licenses/ffmpeg-provenance.json), and copied beside the packaged app.

## Current boundaries

- No CI, public deployment, updater, cloud synchronization, collaboration, AI processing or automatic transcription. Milestone 11 is explicitly planning only.
- Windows x64 is the local test target. Signing, installers, other operating systems and physical display/microphone acceptance remain external/manual work.
- Microphone recording: five minutes. Waveform decoding: ten-minute recordings; longer audio retains playback/transcript workflows. Audience clips: five minutes per prepared clip.
- Original imports: 50 MB through the existing picker/clipboard flows; board drops support local videos up to 2 GB each (4 GB video batch), copied into project storage and streamed for preview. Project JSON: 20 MB. Bundle decoded assets: 100 MB; bundle file: 150 MB. Media preparation/export has additional explicit resource limits.
- Public comparisons accept up to 100,000 normalized characters per source and bounded project snapshots. Oversized, blocked, offline or rate-limited sources show errors. No paywall/authentication bypass or closed-app monitoring.
- PDF OCR remains a later follow-up. Routing is best effort within time/search budgets; dense/enclosed layouts may use direct lines. Yarn is an appearance preset.
- Recovery keeps a previous valid save, not permanent history. Projects are not application-encrypted. Avoid concurrent external writes or cloud-folder synchronization while editing.

[Roadmap](docs/roadmap.md) · [Implementation ledger](docs/implementation-status.md) · [Manual testing](docs/manual-test-roadmap.md) · [Architecture](docs/architecture.md) · [Local results](docs/local-test-report.md)

Milestones 20–23 are implemented and locally verified on the development branch. Launch with `npm start`; [focused testing instructions](docs/manual-test-20-23.md). User acceptance and a rebuilt packaged artifact remain pending.

Media cards now offer Fit, Fill/crop positioning, Actual size and Fit card to media under Appearance. [Milestone 24 and testing](docs/media-fit.md).

Card Appearance now supports title/body typography, text colors, Minimal/Standard/Detailed visibility presets and per-board defaults with placement overrides. Connection text/status and label backgrounds are optional. [Milestone 25 and testing](docs/card-typography.md).

Case Desk now separates local drafts from recovery, offers searchable paginated draft management, guides the first permanent save into a named folder, and explains Open/Import and Backup & share choices. [Milestone 26 and testing](docs/case-desk-clarity.md).

Workspace Appearance includes Forest, Graphite, Paper and Gilded Noir themes; Light/Dark/System modes; coordinated preset/custom accents; canvas controls; and optional neutral-card treatments. Open Appearance → Gilded Noir → Dark → Gold → Apply. [Milestone 27 and testing](docs/workspace-appearance.md).

Connection appearance now has a horizontal toolbar, clearer physical pins and collapsible board defaults with preview, Apply/Cancel, override preservation and explicit Apply to all. [Milestone 28 and testing](docs/connection-workbench.md).

Board actions include card/connection context menus and keyboard/overflow equivalents, anchored editing, safe media replacement, placement stacking, Fit selection / Return view and a collapsible minimap. [Milestone 29 and testing](docs/direct-board-actions.md).

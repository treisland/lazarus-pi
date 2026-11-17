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

The app starts at **Case Desk**. Choose **New investigation**, **Open project**, or **Explore sample case**. The sample is an independent writable copy; New and Sample start as recoverable local drafts, and Save lets you choose a project folder. Return to Case Desk from the project menu. Reopening the last investigation on launch is opt-in.

`npm run demo` prints a fresh `release/demo/Harbor-<UUID>` folder. Choose Open project on Case Desk or in the project menu. The fictional investigation contains generated illustrations, a playable calibration tone, selectable PDF/text, caption cues, shared evidence, people relationships and story views. Its watch is paused and media starts unapproved. Follow the [manual walkthrough](docs/manual-test-roadmap.md).

## Research and present

- Resume investigations from Case Desk with saved workspace context and actual board previews. Search, pin or remove recent entries; locate missing folders and explicitly recover drafts. Removing a recent entry preserves its project files.
- Reuse canonical evidence across independent boards. Organize collapsible sections, nested folders, bookmarks and dated-event timelines.
- Connect evidence with colored lines/yarn, shared junctions, free endpoints, image-detail pins, bends and bounded automatic routing. Inspector controls provide keyboard alternatives.
- Manage project tags with chips, autocomplete, bulk edits, merge/archive and explicit board/project filters.
- Create people/organization/location profiles with portraits, aliases, private notes, supporting evidence and cited confirmed/unverified relationships. Switch between freeform and cycle-safe hierarchy layouts.
- Preview local images, recordings, video, selectable PDF pages and text. Create cited excerpts, follow exact page/timestamp citations, and navigate source backlinks.
- Write private Markdown notes, checklists and stable evidence links. Turn selected notebook text into private cards.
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
- Original imports: 50 MB. Project JSON: 20 MB. Bundle decoded assets: 100 MB; bundle file: 150 MB. Media preparation/export has additional explicit resource limits.
- Public comparisons accept up to 100,000 normalized characters per source and bounded project snapshots. Oversized, blocked, offline or rate-limited sources show errors. No paywall/authentication bypass or closed-app monitoring.
- PDF OCR remains a later follow-up. Routing is best effort within time/search budgets; dense/enclosed layouts may use direct lines. Yarn is an appearance preset.
- Recovery keeps a previous valid save, not permanent history. Projects are not application-encrypted. Avoid concurrent external writes or cloud-folder synchronization while editing.

[Roadmap](docs/roadmap.md) · [Implementation ledger](docs/implementation-status.md) · [Manual testing](docs/manual-test-roadmap.md) · [Architecture](docs/architecture.md) · [Local results](docs/local-test-report.md)

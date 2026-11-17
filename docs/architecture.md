# Architecture — alpha.2

## Boundaries

- src/core.mjs owns schema v3, migration, identity, editing helpers, validation, saved layouts, audience projection, timeline ordering, and Undo/Redo.
- src/case-desk-ui.mjs and src/case-desk.css own the launch interface. src/case-desk-preview.mjs renders bounded PNG previews from actual board geometry. electron/case-desk.cjs owns the profile-local catalog and bounded native folder checks.
- src/app.mjs owns editor state, Case Desk startup/workspace restoration and UI orchestration. src/card-menu.mjs owns the keyboard-accessible picker; src/icons.mjs contains original SVG paths.
- src/stage.mjs renders saved compositions and supports local exploration/reset.
- src/source-preview.mjs previews local bytes and creates cited excerpts. PDF.js is loaded locally with eval, XFA, wasm and remote resource usage disabled; only canvas and extracted text are displayed. Preview workers are destroyed when leaving the source.
- electron/main.cjs owns native dialogs, file permissions, image approval/sanitization, and separate editor/audience windows.
- electron/storage.cjs owns serialized atomic saves, snapshots, locks, external-write detection, original-version preservation, and bundle integrity.

Renderers remain sandboxed with context isolation and no Node integration. Preloads expose operation-specific APIs. Audience windows cannot read projects or call file/editing services. Unexpected navigation, new windows and ambient browser permissions are denied. Explicit editor-only microphone sessions use a short-lived native approval and audio-only main-frame grant; audience/camera/display requests remain denied. External URLs open only in the system browser after confirmation.

## Canonical evidence and placements

Evidence contains content, citations, privacy, attributes, and original source references. Cards contain only placement ID, evidence ID, board ID, geometry, and optional section ID. Validation rejects content fields on placements so they cannot override canonical privacy or content.

Relationships attach to placement IDs on the same board. Reusing evidence creates another appearance, not another evidence record. Duplicating creates independent evidence with remapped internal relationships. Removing an appearance updates local connectors and story references; deleting underlying evidence is a separate confirmed action across all appearances.

Boards share sources and evidence. Folders organize boards. Dates retain earliest/latest values and uncertainty labels rather than pretending all events have precise dates.

## Compatibility and storage

Schema v1/v2 files/bundles migrate to v3 through migrateProject without changing the original input. Placement/source IDs remain stable; original story geometry is captured during migration. The first upgraded save retains the original document as legacy-v1.json or legacy-v2.json. Older alpha software cannot read v3.

Each save captures a snapshot, queues a write, checks the last known file fingerprint, retains a previous valid state, flushes a temporary sibling and renames it. Recovery never replaces a good recovery file with invalid JSON. One writer holds a project lock.

Imported assets stay within a non-junction asset directory. Linked sources require native-picker grants in the app profile; a project cannot grant itself arbitrary local file access. Bundles deduplicate shared assets, verify hashes and filenames, enforce size limits, and import into fresh directories. Integrity does not establish factual authenticity.

## Presentation and privacy

Views reference placement IDs in explicit reveal order and capture independent card, connector, free-endpoint, bend and junction geometry. Optional frames, highlights, and cut/fade settings belong to the view. Content stays live; movement does not change the composition until Refresh layout is used.

Audience projection allowlists visible content, geometry, relationship appearance and citation labels. It excludes private evidence, notebooks, presenter/relationship notes, original paths, originals, and source metadata. Evidence made private is removed from an open audience window even while editing in Research.

Image inclusion requires explicit approval bound to a SHA-256 digest of the original. Main rechecks the digest, generates a bounded native PNG thumbnail, and strips original bytes/metadata. Changed files fail closed until reapproved. Requests are sequenced so slow preparations cannot overwrite a newer view. Complete research bundles remain private research exports, not audience exports.

## Scope boundaries

PDF.js provides restricted local document rendering. Pinned FFmpeg provides isolated, bounded metadata-stripped audio/video preparation, with retained license/build provenance. Signing, distribution services, cloud processing, collaborative editing, AI, and CI remain outside this branch. No comprehensive security or accessibility certification is claimed. Broader adversarial/hardware testing remains part of the roadmap.

## Recoverable import drafts

Unsaved imports choose a file first and persist in a managed draft under the application profile. New investigations and independent sample copies also start as managed drafts. Case Desk lists validated recoverable drafts with timestamps and identifying locations; startup recovery is explicit unless the user has opted into reopening the registered last investigation. Explicit Save copies referenced assets into a chosen empty project folder before transferring the writer lock; cancellation retains the draft. Imported projects cannot supply arbitrary draft locations. Board media elements are keyed by placement and remain mounted through selection and geometry updates.

## Case Desk startup and local catalog

Case Desk is integrated into the alpha.2 startup path. A ready-state gate keeps the editor hidden until the launch screen or an explicitly reopened workspace is ready. The user can return to the current investigation without discarding its state. New/Open/Sample/resume/locate/recovery/drop actions share the existing save, migration, candidate-store and lock protections; a timed-out candidate cannot attach later and replace a newer investigation.

The application profile stores a versioned case-desk.json catalog containing recent project paths/identities, pins, last-opened times, the reopen preference, validated workspace context and bounded actual-board PNG previews. This machine-local catalog is separate from investigation schema 3, research bundles and audience exports. It may include private research previews; it remains local profile data, not public presentation material. Removing a recent entry changes this catalog and preserves project files. Reopen is disabled by default; missing, moved, blocked or slow folders fall back to actionable Case Desk status.

Native folder reads use bounded foreground/background queues, coalescing, timeout/late-result guards and candidate lock cleanup. Draft enumeration accepts managed directories, rejects symbolic links/junctions and bounds traversal. Dropped files/folders must come through native File capabilities; forged paths and website URLs cannot grant file access. Recovering a draft does not silently overwrite a saved investigation.

Targeted local verification currently passes 9 catalog/domain checks and 9 production Electron journeys. Maintainer keyboard/contrast/device acceptance and the final combined/package gate remain pending.

## Roadmap feature modules

- `tags.mjs` and `tag-ui.mjs` own stable project tag identities, conservative legacy text migration, management, bulk assignment and composable visible filters. `bookmarks.mjs` and `folder-navigation.mjs` own research navigation without duplicating evidence.
- `notebook.mjs` renders a restricted Markdown dialect using text nodes. Checklists edit portable source text; internal links reference canonical evidence. The notebook never enters audience projection.
- `connectors.mjs` owns free endpoints, junction networks, normalized detail pins, reference-safe duplication and bounded cached obstacle routing. `story-layout.mjs` freezes geometry separately from live relationship content.
- `people.mjs` and `people-ui.mjs` layer typed profiles and reversible hierarchy layouts over canonical evidence. Iterative graph grouping retains cycles/multiple parents. Portraits, supporting links and private profile notes are research attributes, excluded from audience output.
- `audio-model.mjs`, `audio-research.mjs`, `audio-recorder.mjs`, `audio-narration.mjs` and native `audio-security.cjs` handle local transcripts, PCM waveforms/recordings, timestamp navigation and narration schedules. Capture and preparation limits are explicit in the UI.
- `research-watches.mjs` validates local watch state; `research-watch-ui.mjs` schedules app-open checks and review. `research-fetch.cjs` pins public DNS destinations, revalidates redirects, limits response size and enforces cumulative request/deadline budgets. Remote bytes are parsed as inert text, never executed. Accepted findings reuse the existing source/evidence model; fetches cannot rewrite claims automatically.
- `presentation-model.mjs`, `stage.mjs`, `prepared-media.cjs`, `presentation-media.cjs` and `audience-export.cjs` produce audience allowlists and offline playback. Original media is copied only after content verification, decoded with restricted formats/protocols and re-encoded. Private material, transcripts, profile notes, source paths and watch state stay excluded. `offline-player.mjs` runs under a restrictive hash-based CSP with no application API.
- Local build provenance records the exact application archive and renderer hashes. The packaged test runner verifies those artifacts, then exercises production Electron journeys. CI and public distribution remain deferred.

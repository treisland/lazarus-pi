# Architecture — alpha.1

## Boundaries

- src/core.mjs owns schema v2, migration, identity, editing helpers, validation, saved layouts, audience projection, timeline ordering, and Undo/Redo.
- src/app.mjs owns editor state and UI orchestration. src/card-menu.mjs owns the keyboard-accessible picker; src/icons.mjs contains original SVG paths.
- src/stage.mjs renders saved compositions and supports local exploration/reset.
- src/source-preview.mjs previews local bytes and creates cited excerpts. PDF.js is loaded locally with eval, XFA, wasm and remote resource usage disabled; only canvas and extracted text are displayed. Preview workers are destroyed when leaving the source.
- electron/main.cjs owns native dialogs, file permissions, image approval/sanitization, and separate editor/audience windows.
- electron/storage.cjs owns serialized atomic saves, snapshots, locks, external-write detection, original-version preservation, and bundle integrity.

Renderers remain sandboxed with context isolation and no Node integration. Preloads expose operation-specific APIs. Audience windows cannot read projects or call file/editing services. Browser permissions, unexpected navigation, and new windows are denied. External URLs open only in the system browser after confirmation.

## Canonical evidence and placements

Evidence contains content, citations, privacy, attributes, and original source references. Cards contain only placement ID, evidence ID, board ID, geometry, and optional section ID. Validation rejects content fields on placements so they cannot override canonical privacy or content.

Relationships attach to placement IDs on the same board. Reusing evidence creates another appearance, not another evidence record. Duplicating creates independent evidence with remapped internal relationships. Removing an appearance updates local connectors and story references; deleting underlying evidence is a separate confirmed action across all appearances.

Boards share sources and evidence. Folders organize boards. Dates retain earliest/latest values and uncertainty labels rather than pretending all events have precise dates.

## Compatibility and storage

Schema v1 files/bundles migrate through migrateProject without changing the original input. Placement/source IDs remain stable; original story geometry is captured during migration. The first v2 save retains the original v1 document as legacy-v1.json. Older alpha software cannot read v2.

Each save captures a snapshot, queues a write, checks the last known file fingerprint, retains a previous valid state, flushes a temporary sibling and renames it. Recovery never replaces a good recovery file with invalid JSON. One writer holds a project lock.

Imported assets stay within a non-junction asset directory. Linked sources require native-picker grants in the app profile; a project cannot grant itself arbitrary local file access. Bundles deduplicate shared assets, verify hashes and filenames, enforce size limits, and import into fresh directories. Integrity does not establish factual authenticity.

## Presentation and privacy

Views reference placement IDs in explicit reveal order and capture independent layout geometry. Optional frames, highlights, and cut/fade settings belong to the view. Content stays live; movement does not change the composition until Refresh layout is used.

Audience projection allowlists visible content, geometry, relationship appearance and citation labels. It excludes private evidence, notebooks, presenter/relationship notes, original paths, originals, and source metadata. Evidence made private is removed from an open audience window even while editing in Research.

Image inclusion requires explicit approval bound to a SHA-256 digest of the original. Main rechecks the digest, generates a bounded native PNG thumbnail, and strips original bytes/metadata. Changed files fail closed until reapproved. Requests are sequenced so slow preparations cannot overwrite a newer view. Complete research bundles remain private research exports, not audience exports.

## Scope boundaries

Local PDF rendering is the only new runtime dependency. Signing, distribution services, cloud processing, collaborative editing, AI, and CI remain outside this branch. No comprehensive security or accessibility certification is claimed. Broader adversarial/hardware testing remains part of the roadmap.

## Recoverable import drafts

Unsaved imports choose a file first and persist in a managed draft under the application profile. A validated local pointer restores the latest draft. Explicit Save copies referenced assets into a chosen empty project folder before transferring the writer lock; cancellation retains the draft. Imported projects cannot supply arbitrary draft locations. Board media elements are keyed by placement and remain mounted through selection and geometry updates.

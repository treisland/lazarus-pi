# Alpha architecture

## Boundaries

- src/core.mjs: schema validation, sample data, editing helpers, identity remapping, history, geometry, and audience projection. No Electron or filesystem dependencies.
- src/app.mjs: editor state, semantic edits, canvas interactions, source inspection, and story controls.
- src/stage.mjs: shared text/relationship presentation renderer.
- electron/main.cjs: trusted desktop services, dialogs, source permissions, and audience lifecycle.
- electron/storage.cjs: serialized atomic saves, recovery, locks, conflict detection, imports, and bundle integrity.
- Separate sandboxed preloads expose narrow editor and audience APIs. Audience has no project-editing or filesystem bridge.

Renderers use context isolation, sandboxing, disabled Node integration, restrictive CSP, blocked navigation/windows, and denied browser permissions. Imported notes are rendered as escaped text. External web pages are not embedded or fetched automatically.

## Identity and relationships

All research objects have stable UUIDs. Connections refer to card IDs and explicit edge anchors. Duplicating a selection remaps links only when both endpoints are included. Deleting cards removes attached connections and story references atomically. Section deletion releases members without deleting evidence. Collapse changes visible endpoints without changing the saved targets.

The alpha currently conflates evidence items with their board placements. It deliberately limits a project to one board. Multi-board reuse must introduce a migrated content/placement model before implementation.

## Storage and privacy

One writer owns a project lock. Every save captures a snapshot, queues writes, retains the previous valid document, writes/flushed a temporary sibling, and renames it. A content fingerprint detects external writes. Explicit recovery can restore after corruption without replacing the last good recovery with invalid JSON.

Assets are copied into a direct project asset directory. Junction asset directories and escaping references are rejected. Linked sources require app-profile grants established through a native file picker; arbitrary imported paths cannot grant access.

Portable bundles are validated before creating a fresh import directory. They contain an explicit manifest, safe filenames, bounded sizes, and SHA-256 integrity values. Integrity does not establish authenticity or factual correctness. Linked sources are copied into the exported bundle without changing the active project.

Audience projection uses explicit field allowlists. It excludes private cards, relationship notes/citations, notebooks, presenter notes, paths, original source files, and source metadata except audience-facing citation titles/locations. Complete research bundles retain private content and must not be confused with audience distribution.

## Deliberate limits

No rich HTML, arbitrary embedded pages, cloud processing, plugin execution, updater, or telemetry. No claims of formal security certification or comprehensive accessibility conformance. File/media parsing limits and packaged verification are local alpha controls; broader adversarial review belongs to the next SDLC stage.

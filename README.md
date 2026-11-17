# True Holmes

Local-first visual research and storytelling. Windows desktop development build **1.0.0-alpha.1**.

## Test this branch

```powershell
git fetch origin
git switch codex/research-story-foundations
npm ci
node node_modules/electron/install.js
npm start
```

For a new checkout, use `gh repo clone treisland/true-holmes`, enter the directory, and run the commands above. Node.js 22.13 or newer is required for tooling. This repository is private.

## What changed

- **Reusable evidence:** content lives once; multiple board appearances have independent position and size. Edit content on either board and it updates everywhere.
- **Boards and folders:** create boards, group them in nested folders, and reuse existing evidence. Removing a card removes only that appearance; Delete evidence everywhere is a separate confirmed action.
- **Saved story compositions:** story layouts remain independent of later board movement. Refresh deliberately, set frame coordinates, choose cut/fade, highlight evidence, and reveal in saved order.
- **Approved audience images:** image cards can include a sanitized PNG rendering in the audience window. Approval is tied to the original file hash; a changed file requires reapproval. Original files and metadata are excluded.
- **Media cards and import drafts:** Image/Audio choices pick a matching file and display actual media on the board. Imports work before choosing a folder, using a recoverable local draft. Save project lets you choose a folder later.
- **Source inspection:** preview local text, images, audio, and PDF pages; select a passage to create a cited excerpt. PDF citations reopen their page. Source navigation returns to the previous board, selection, and viewport.
- **Audio excerpts:** define a playback range and create an evidence card with timestamped citation. Previewing the excerpt restores its range. Transcript text can be pasted during preview and used for quotes; the transcript itself is session-only.
- **Research tools:** drag between card-edge pins, use elbow paths/manual bends, enter structured person/event details, inspect dated events in Timeline, and turn notebook selections into private cards.

## Upgrade an existing alpha project

Schema v1 projects and research bundles migrate to schema v2 in memory. Existing placement IDs, source IDs, connections, and citations are preserved. The first save retains the original document as `legacy-v1.json`, plus the normal previous-save recovery file.

**Older alpha builds cannot read schema v2.** Keep a separate copy of important investigations before testing. Use `legacy-v1.json` in a separate project copy if you need to return to the original build; it does not include later edits.

## Local workflow

1. Start with the fictional Harbor Archive sample, or create an investigation. You can import files immediately; an unsaved investigation is kept as a local draft and restored on restart. Use Save project to choose your own folder.
2. Choose Add evidence: Note, Quote, Question, Person, Event, Source, Image, or Audio. Image/Audio opens a file picker and attaches the selected file. Cards show images or recording controls; older empty cards offer Choose image/recording. Keyboard navigation and typeahead are supported.
3. Import or link original files in Sources, then open a preview. Select text to create an excerpt, or create an image/audio card.
4. Attach citations in the inspector. Set a source file on a card when appropriate.
5. Drag between pins or use Connect for a keyboard-accessible alternative. Add labels, source references, styles, and optional manual bends.
6. Organize sections, boards, folders, and dated events. Reuse evidence without copying its content.
7. In Story, save selected evidence or all matching evidence on the active board. Organize chapters, set framing, refresh layouts deliberately, and add private presenter notes.
8. For an image, attach the image source and explicitly allow the whole rendered image in audience views. Check the pixels for private details first. Uncheck/recheck approval after a file changes.
9. Present opens a separate audience window. Pan/zoom to explore and use Return to saved view to restore framing. Arrow keys navigate, F toggles full screen, and Escape closes the audience window.
10. Export complete research bundles to back up or move a project. They collect linked originals and **include private research**; they are not audience exports.

## Local validation and packaging

```powershell
npm run check
npm run package
```

Run `release/True Holmes-win32-x64/True Holmes.exe` with the entire folder intact. This is an unsigned portable application, not an installer. There is no CI, cloud service, telemetry, updater, or publication pipeline in this branch.

The checks cover domain/storage regressions, the original workflows, the Add Evidence menu, and the new foundations. The Electron runtime installation is explicit after `npm ci`.

## Project ownership and limits

Projects contain `project.json`, `assets/`, optional `legacy-v1.json`, `recovery.json`, and a lock while open. Linked-file grants live in the local app profile. Bundles collect linked files and verify their integrity on import.

- Full research bundles contain private notes and originals. Audience-safe downloadable packages are not implemented.
- Audience media currently supports approved still images. Audio/video presentation and narration are later work.
- PDF previews render one bounded local page at a time, with selectable extracted text. Scanned pages without text need OCR, which is not implemented. PDF actions, annotations, scripting, and remote websites are not enabled.
- Audio waveform editing, saved transcript imports, microphone recording, and automatic transcription remain planned.
- Folders organize boards. Animated nested evidence-folder workspaces, image-detail pins, free endpoints, junctions, and obstacle routing remain planned.
- Notes remain plain text. Selected notebook text can become a private card; rich formatting and internal note links remain planned.
- Yarn is a lightweight appearance preset, not physical simulation.
- Autosave/recovery preserves the previous valid document, not long-term history. Local projects are not application-encrypted. Avoid concurrent external writes or cloud synchronization while editing.
- Imports/previews are bounded: original files 50 MB, document preview 20 MB, text preview 2 MB, audience images 20 MB, project document 20 MB, bundle decoded assets 100 MB, bundle file 150 MB.
- Windows x64 is validated locally. Installers, signing, updates, other platforms, screen-reader/hardware acceptance, and larger-project capacity remain pending.

[Milestones](docs/roadmap.md) · [Branch acceptance guide](docs/manual-test-alpha-1.md) · [Architecture](docs/architecture.md) · [Local validation](docs/local-test-report.md)

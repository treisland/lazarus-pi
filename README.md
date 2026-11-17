# True Holmes

Local-first visual research and storytelling. Windows desktop alpha, version **1.0.0-alpha**.

## Clone and run

```powershell
git clone https://github.com/treisland/true-holmes.git
cd true-holmes
npm ci
node node_modules/electron/install.js
npm start
```

The repository is private; authenticate with your GitHub account before cloning. Build output is not committed. To create the portable Windows app locally, run `npm run package`.

## Run the packaged alpha

Open `release/True Holmes-win32-x64/True Holmes.exe`. Keep the entire folder together. This is an unsigned portable application, not an installer. No account or network connection is required for local research.

The app starts with **The Harbor Archive**, an explicitly fictional sample. Use the project menu (•••) to save it into a folder or create a new investigation.

## Develop and test locally

Requires Node.js 22.12 or newer and npm.

```powershell
npm ci
node node_modules/electron/install.js
npm start
```

Local validation:

```powershell
npm run check
npm run package
```

Electron 45 uses an explicit runtime installation command. The lockfile pins the development dependencies. There is no CI, cloud service, analytics, auto-update, or publishing workflow in this iteration.

## First workflow

1. Save the sample, or create a new investigation in an empty folder.
2. Choose Add evidence to open the grouped card menu. Select Note, Quote, Question, Person, Event, Source, Image, or Audio. Use arrow keys, Home/End, or type a name to navigate; Enter adds the card and Escape closes the menu. Edit the new card in the inspector.
3. In Sources, import a file, link a local file, or add reference metadata and a web link.
4. Select a card or relationship and attach a citation with a page, paragraph, or timestamp.
5. Select a card and choose Connect. Set endpoints, pins, label, direction, style, and supporting citations.
6. Shift-click cards to select several. Create a section, duplicate, or move the selection. Drag a card's resize handle to change its size.
7. In Story, save a board view, organize views into chapters, choose included cards, and add presenter notes.
8. Present opens a separate audience window. Use Next, arrow keys, or reveal steps. Press F in the audience window for full screen.
9. Export a complete research bundle to move or back up the project. This bundle includes private research and original imported/linked files.

## Included

- Modern light/dark interface, search, plain-text notebook, contextual inspector, accessible evidence/relationship list.
- Note, person, event, quote, source, question, image, and audio cards.
- Attached labeled connectors with clean, thread, yarn-like, and dashed appearances; selectable edge pins and reconnecting through inspector controls.
- Pan/zoom, multi-selection, drag/resize, section movement/collapse, Undo/Redo, and subtle/reduced motion.
- Local project folders, serialized autosave, previous-save recovery, project locks, external-write detection, copied/linked assets, and relinking.
- Integrity-checked portable research bundles that collect linked files.
- Chapters, story views, presenter notes, manual reveals, and a separate restricted audience window.
- Local image preview and basic audio playback through source preview.

## Important alpha boundaries

- One board per project. Cards are currently single placements; reusable multi-board evidence is a later schema extension.
- Views save explicit card inclusion, using the cards' current positions. Independent camera framing, presentation snapshots, and automatic view-layout preservation are not implemented.
- Audience output includes text, relationships, and citation labels. Original images/audio/documents are deliberately omitted. Embedded media playback and redacted excerpt delivery require additional work.
- Full research bundles are **not audience exports**. They contain private notes, sources, and originals. Share them only as complete research projects.
- Sections are implemented; nested folders, junction pins, image-detail pins, and infinite nesting are deferred.
- Yarn is a lightweight visual treatment, without physical simulation or obstacle routing.
- Document files open in their system application after confirmation. There is no built-in PDF viewer, OCR, waveform editing, recording, or transcription.
- Note text is plain text. File preview limit: 50 MB per file. Portable bundle limit: 100 MB decoded assets / 150 MB input bundle.
- Bundles use a validated JSON/base64 container (`.thbundle`), not ZIP compression.
- Windows x64 is the locally validated platform. Signing, installer, updates, and other OS builds are deferred.
- Recovery retains the previous valid save, not long-term version history. Back up important projects separately.
- Local storage is not application-encrypted. Avoid simultaneous editing or synchronization writes from other applications.

## Project format

```text
Investigation/
  project.json
  recovery.json
  assets/
  .true-holmes.lock    # present while open
```

Linked-file permissions are stored in the local app profile, not imported from project files. A moved project may require relinking. Bundles collect linked originals for portability.

See [alpha plan](docs/alpha-plan.md), [local test report](docs/local-test-report.md), and [architecture](docs/architecture.md).

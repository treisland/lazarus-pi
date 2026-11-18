# Local validation history

The sections below record earlier builds. Their counts and limitations are historical; the final alpha.2 packaged candidate record supersedes earlier packaged results; the later milestones 20–23 section records separate development verification. Current manual acceptance uses [the roadmap walkthrough](manual-test-roadmap.md).

Current alpha.2 candidate: **223 local checks passed** (112 model/storage and 111 Electron journeys), plus the 400-card / 200-connection routing benchmark. All **15 packaged suites / 111 Electron journeys passed**. See the final candidate record below.

Build: True Holmes 1.0.0-alpha. Platform: Windows x64. Date: 2026-11-17.

## Automated local results

- `npm run check`: 14 document/storage tests and 12 actual Electron workflow journeys passed.
- `npm run package`: Windows portable application created successfully.
- Same 12 journeys executed against the packaged executable, using isolated temporary projects and profiles. Passed with no captured renderer exceptions.
- Dependency installation audit reported zero known vulnerabilities at installation time. This is not a security certification.

## Covered behavior

Sample startup; constrained renderer APIs; local save, rename, and autosave; sections collapse/expand; card attributes; keyboard movement; Undo/Redo; duplication; citations; source library; private notebook; relationship styling; chapters and private presenter notes; separate audience window; reveal navigation; complete research export; save/reopen; copied image preview; linked-file preview, missing-file feedback and relinking; collected linked assets; new-card and connection creation; drag and resize with stable connection identities; reduced-motion preference; bundle import with restored media.

Storage/domain tests cover reference integrity, unsafe geometry and paths, private-data allowlisting, previous-save recovery, invalid-save preservation, concurrent writer rejection, external changes, mutable save snapshots, asset junction rejection, and bundle tampering/traversal/missing assets. Executable asset references are rejected.

## Visual review

Reviewed research-light and story-dark screenshots from the running app. Corrected canvas scroll offset, card text clipping, and placement from non-canvas panels. Screenshots and machine-readable reports are in test-results/.

## Remaining manual validation

- Maintainer exploratory testing with a real investigation.
- Physical two-monitor presentation, monitor disconnect/reconnect, and clicker devices.
- Screen-reader review, forced-colors review, touch hardware, and comprehensive focus-restoration testing.
- Actual disk-full/process-kill fault injection. Automated tests validate recovery/conflict mechanisms but do not establish all power-failure guarantees.
- Representative large-board and long-media performance targets.
- Broader audio codec coverage; image preview was exercised end to end, but the full audio format matrix was not.
- Installer/signing, other operating systems, and public distribution are not part of this alpha.

## Historical initial-alpha limitations

See README.md for the complete list. Particularly: one board; no separate reusable placements; views use current card geometry; audience output is text/relationships/citation labels, without original media; complete research bundles include private content; no nested folders, transcription, cloud, CI, updates, or audience export package.

## Add Evidence menu update

Implemented the grouped icon menu, matching sidebar/card icons, mouse dismissal, keyboard navigation, and light/dark styling. Five additional local Electron journeys cover menu structure and all eight types; arrow/Home/End/typeahead navigation; Escape/Tab focus restoration; pointer and keyboard activation; and short-window scrolling. The existing 14 document/storage tests and 12 application journeys remain part of npm run check. No CI added.

## Research/story foundations — 1.0.0-alpha.1

Branch: codex/research-story-foundations. Manual acceptance remains pending.

- Local check suite: **24 domain/storage tests + 12 application journeys + 5 menu journeys + 9 foundation journeys = 50 checks**.
- Rebuilt Windows x64 portable application; all **26 Electron journeys** also passed against the packaged executable, including local PDF worker loading.
- Reviewed screenshots for source-page preview, saved image view, and the research board.
- Added regression coverage for v1 migration/original preservation; canonical evidence and independent appearances; deletion/Undo; saved layout refresh; folder-cycle/cross-board validation; approved-image metadata stripping, changed-source rejection and privacy changes during presentation; text/PDF excerpts and exact page navigation; audio ranges; folders/timeline/notebook excerpts; drag-to-connect/manual bends; and shared bundle asset deduplication.
- Preview cancellation stops audio and destroys PDF workers when leaving the source. No CI or external processing was introduced.

Not established by these checks: maintainer usability acceptance, physical display/clicker behavior, full screen-reader conformance, scanned-PDF OCR, the complete audio-codec matrix, realistic large-board capacity, or process/power-loss guarantees under every filesystem condition. See manual-test-alpha-1.md before treating the branch as accepted.

## Manual bug reports — media cards, imports and Cancel

- Image and Audio choices now pick and attach a matching file; older empty media cards expose an attach/replace action.
- Board cards render images and native recording players. Audio excerpts honor their saved range. Keyed card reconciliation preserves playback through selection/movement; entering Story/Present pauses research playback.
- File selection comes first. Imports into an unsaved investigation use a recoverable local draft, with no folder picker. Explicit Save chooses a folder and copies referenced assets while preserving the draft on cancellation/failure.
- Required-field validation still applies to submission; Cancel bypasses validation in every shared dialog.
- Local suite: **28 domain/storage tests + 12 original journeys + 5 menu journeys + 9 foundation journeys + 7 media/import/dialog regressions = 61 checks**.
- The seven media regressions also run against the rebuilt Windows package. Native dialog APIs are exercised with queued responses (without test-folder/test-asset shortcuts), checking file/folder ordering, cancellation, draft resume, Save As, actual decoded images/audio, retained player identity and excerpt playback.
- Manual exploratory acceptance remains pending. No microphone recording or audience audio delivery is introduced by these fixes.

## Section usability fixes

- Section title and grip drag the group with member offsets preserved. A bottom-right handle resizes the boundary; Fit boundary to members restores a snug outline.
- The section inspector lists explicit membership checkboxes. Adding a member, including through the card inspector, fits the boundary. Removing membership preserves evidence.
- Empty sections are placed beside existing board content and creation centers the section. Selected cards can be grouped using Create section from selection.
- Local suite: 62 checks (28 domain/storage, 13 editor journeys, 5 menu, 9 foundations, 7 media). The editor regression covers membership, group movement, resizing, undo, empty placement, and save persistence.

## Final alpha.2 local candidate — 2026-11-17

Accepted scope: milestones **1–15**, with milestone 11 planning only. Later roadmap additions remain separate. Branch: `codex/roadmap-local-implementation`; draft review: [PR #16](https://github.com/treisland/true-holmes/pull/16). Maintainer manual acceptance remains pending.

- `npm run check`: exit 0; **112 model/storage checks + 111 Electron journeys = 223 checks**, plus the bounded routing benchmark. Log and summary: `test-results/roadmap-check.log`, `test-results/local-verification.json`.
- `npm run package`: exit 0; unsigned Windows x64 portable application at `release/True Holmes-win32-x64/True Holmes.exe`. Keep the entire application directory together.
- `npm run check:packaged`: exit 0; **all 15 suites / 111 actual Electron journeys passed**, no missing suites. Machine-readable provenance/results: `test-results/packaged-verification.json`; log: `test-results/packaged-check.log`.
- Build source: `9af9df285ac8585c5fed2d696cd489d7051df13e`. Packaged harness revision: `1d5e993e6dc40807ba5179894ce4f609c627e2d5`. The latter changes only a test to await completed narration approval and verify the exact WAV hash; its seven journeys also passed separately in development mode. Packaged production source is unchanged.
- Application archive SHA-256: `940a3083ea5752ca08c2c204b922b3850953801a2fee16a0bff59f2ef3a87e7c`. Bundled FFmpeg SHA-256: `04e1307997530f9cf2fe35cba2ca7e8875ca91da02f89d6c7243df819c94ad00`. `resources/build-manifest.json` records both, the source commit, platform and build time. Uncommitted roadmap documentation is recorded as excluded from the package; production tracked changes were empty.
- Capacity fixture: 400 cards / 200 connections. Packaged load ~309 ms, redraw/filter ~409 ms on this machine. These are observations, not universal performance guarantees. Obstacle-search budgets can produce direct-line fallbacks.
- Visual review included Case Desk first launch and compact/recovery states, plus story privacy/error handling. Automated journeys verify actual decoded images, audio/video, PDF pages, microphone capture through a simulated device, separate audience output and exported HTML playback.
- Fresh editable demo and private bundle generated successfully: `release/demo/Harbor-3d08bbb1-8fd6-463a-80f2-46f9b5026c9f`. Open the folder from Case Desk. `npm run demo -- --bundle` generates another independent copy. The fixture is fictional; its synthetic calibration tone is not speech, and its watch is paused.

The first packaged attempt caught a test sampling narration approval before asynchronous hashing completed. The corrected test waits for committed approval and verifies the imported file's actual SHA-256; the subsequent complete packaged run above passed. No production change was needed.

Reproduce with `npm ci`, `node node_modules/electron/install.js`, `npm run check`, `npm run package`, then `npm run check:packaged`. Use [the 15-milestone manual walkthrough](manual-test-roadmap.md) for acceptance. Schema 1/2→3 migration retains original-format backups; retain an independent copy before upgrading an irreplaceable investigation.

Manual testing still covers real microphones/speakers, physical multi-monitor presentation/clickers, screen readers/forced colors, broader codec/long-media cases, usability and destructive filesystem/power-loss scenarios. This candidate adds no CI, signing, installer/updater, cloud synchronization, collaboration, AI processing, automatic transcription or closed-app monitoring. OCR and Case Desk templates remain later work.
# Milestones 20–23 local implementation

November 17, 2026 — development source on `codex/roadmap-local-implementation`, version `1.0.0-alpha.2`. This later uncommitted work is separate from the historical packaged candidate recorded below. The existing portable executable was not rebuilt or verified for these changes. User manual acceptance is pending.

`npm run check` completed all 22 constituent scripts, including the original application, storage, migration, media, audio, presentation, navigation, people, tagging, research, Case Desk and performance suites and the new milestone suites. Captured output: `test-results/milestones20-23-full-check.log`. No suite reported a failure. After that gate, focused Source Library/Dossier checks passed again for source-tab keyboard semantics and the primary-button styling fix. Expanded connection checks also passed for keyboard bends, presets, all four target edges after zoom/pan and pointer-cancel rollback. `git diff --check` passed.

## Requirement-to-evidence audit

| Milestone / requirement | Implementation and inspected evidence |
|---|---|
| 20: individual notes, legacy text, Markdown/checklists/links, autosave/search/pin/archive | `notes-model.mjs`, `notes-workspace.mjs`; 3 model checks and 5 Electron workflow groups, plus existing notebook/core/application checks |
| 20: contextual dock, related notes and time/page backlinks | Take note integration in `app.mjs`, source reader and audio reader; Electron workflow captures an interview timestamp, opens its note/excerpt and seeks back to that time |
| 20: mixed text and private voice clips | Actual fake-device microphone capture through production recording IPC; Stop releases tracks, automatically saves local audio, and clip/text/context survive restart |
| 20: private excerpt and audience exclusion | Domain tests clear ordinary privacy flags and verify excerpt/voice identities remain excluded; audience projection, reveal groups, preparation and approval paths explicitly exclude private note material |
| 21: pinned identity/status/context and tabs | `dossier.mjs`/CSS decorates existing handlers; 4 Electron groups verify source thumbnail/context, grouping, edits across immediate tab switches, person fields and remembered tabs |
| 21: citations/privacy/destructive scopes and existing workflows | Existing foundations, media, audio, people, tags, navigation and application suites run through the new tabs/menu; remove placement and delete everywhere retain distinct controls and existing safeguards |
| 21: resize and preview lifecycle | Keyboard separator resizing and restart checked; static inspector thumbnails avoid a second playing preview, and stale asynchronous previews are guarded by project/source revision |
| 22: responsive source grid/list and type previews | `source-library.mjs`/CSS and `source-previews.mjs`; decoded image, video fixture, PDF first page, audio waveform, text and web placeholder fixtures; no automatic remote page metadata requests |
| 22: search/filter/sort/count/availability | 7 Electron groups cover real source data, combined search/type/usage filters, list selection, missing-file scan and relink, and persisted view preference |
| 22: import versus evidence, destination and Used by | Source drop deduplicates without adding a card; Add to board creates evidence/citations on the chosen board; Used by accounts for two reused appearances and navigates to the chosen one |
| 22: details/copy/metadata/selection | Single/double click preview, metadata save, exact copied URL using a clipboard stub, keyboard Details/Used by tabs, preview refresh, and restart assertions |
| 23: valid endpoints and exact targets | 4 model checks and 9 Electron workflow groups; no new empty/self links, exact top/right/bottom/left highlights and commits after zoom/pan, invalid/Esc/pointer-cancel restoration; covered pins rejected in connector regression |
| 23: reconnect/legacy repair | Endpoint dragging preserves identity/notes and supports Undo/Redo/reopen; original connector suite repairs a retained free endpoint; migrated self-links remain inspectable and are excluded from audience |
| 23: independent manual routing and geometry | Multiple bend creation/drag, keyboard adjustment with Undo, saved geometry independence, Auto reset, validated bend limits and story/offline geometry rendering |
| 23: defaults/overrides/pills/pins/legend | Per-property inheritance/reset model checks, individual overrides, mixed batch changes, explicit override replacement with Undo, Minimal/Pins & Yarn presets, legend and future-new-board preference assertions |
| 23: detail pins and delivery | PDF detail pin position checked against actual contained image bounds after width/height changes; original image-pin checks retained. Metal pins, dotted lines and bends verified in story and separately loaded standalone offline export |
| Shared: capacity, focus, themes, reduced motion and compatibility | Full gate retains 400-card/200-connection load/filter, bounded routing, schema/storage/recovery, keyboard/focus and existing theme/reduced-motion checks. Inspected screenshots: `test-results/evidence-dossier.png`, `source-library.png`, `connection-editing.png` |

The implementation audit is complete for local delivery. The milestone acceptance checklists remain unchecked for maintainer testing: physical microphone/touch/pen behavior, subjective visual acceptance, all personal project combinations and a rebuilt packaged artifact are not claimed by automated development checks. [Manual test guide](manual-test-20-23.md).

## Milestone 24: media fit and crop positioning

November 17, 2026, local source on `codex/roadmap-local-implementation`. Added centered Fit, Fill with position sliders and explicit drag/keyboard crop editing, Actual size, Reset position and Fit card to media. Per-placement framing is validated, persisted and copied on duplication while reused evidence remains independent. Local players and YouTube iframes retain their identities when framing changes. Image/PDF detail pins account for fit, position and native size; clipped-away details retain original coordinates and end visibly at the crop boundary.

`npm run check` completed successfully: `test-results/milestone24-full-check.log` ends with `FULL_CHECK_EXIT=0`. After the last crop-boundary geometry adjustment, `npm run test:media-fit` passed 3 model checks and 6 Electron workflow groups, and `npm run test:connectors` / `npm run test:source-library` passed again. `git diff --check` passed. Screenshot inspected: `test-results/media-fit.png`.

The focused suite verifies all three sizing modes, uncapped card media area, crop drag and arrow keys, reset, pointer cancellation, single-step Undo, real rendered detail-pin alignment, Fit card aspect ratio, independent reused placement, duplication, validation, retained local video time/element, YouTube frame dimensions/identity and save/restart. Viewer and existing PDF detail-pin regressions also passed. The full-screen viewer and audience composition framing stay independent of board placement settings. YouTube native sizing means the standard 640 × 360 embed viewport; original resolution is unavailable through the embed.

[Milestone scope and manual test steps](media-fit.md). User acceptance and a rebuilt packaged artifact remain pending. Milestones 20–23 were separately confirmed by the user before this work.

## Milestone 25: card typography and optional information

November 17, 2026, local source on `codex/roadmap-local-implementation`. `npm run check` passed; the captured log `test-results/milestone25-full-check.log` ends with `FULL_CHECK_EXIT=0`. `git diff --check` and syntax checks passed. The existing portable executable was not rebuilt.

Three new model checks and six Electron workflow groups verify:
- Separate title/body font, size, weight/style, alignment and text-color settings; bounded appearance data and explicit audience field allowlisting.
- Minimal, Standard and Detailed visibility; no empty body placeholder or empty connection pill; retained body text; and a private marker that remains visible when the citation footer is hidden.
- Board defaults, per-placement overrides, reset with Undo, independent reused evidence, duplicate model state and save/restart.
- Optional connection label/status, selectable endpoint-based accessible names, font/color settings, custom and absent backgrounds, inherited defaults and preserved legacy certainty.
- Actual story preview, a separate audience window, and a separately opened sandboxed standalone export, including hidden metadata and persistent typography.
- Both themes and existing media/privacy/presentation/navigation/performance/connector workflows through the full gate.

The people-board regression now explicitly turns on Show status before asserting visible Confirmed text. Its certainty storage, citation, directed arrow, line semantics, filtering and persistence assertions remain intact. New connections can stay visually minimal while retained legacy relationships keep their established certainty display. A Windows newline normalization issue in the shared offline rendering script was corrected before the successful combined gate.

Inspected screenshot: `test-results/card-typography.png`. The requested POC is retained in `design/concepts/true-holmes/card-typography-poc.png`. [Scope and manual steps](card-typography.md). User acceptance remains pending; milestone 24 was separately confirmed by the user before this work.

## Title editing follow-up

November 17, 2026. Inspector title saving succeeded in the initial keyboard/source-card reproduction; direct title editing needed a clearer entry point. Added an explicit Edit button, a visibly editable title field and Enter-to-finish. A real pointer test found that board drag capture swallowed title double-clicks; title activation now happens before capture, without treating a dragged title or intervening click as a double-click.

`npm run test:title-editing` passes three Electron workflow groups using the sample Station log card: pointer/keyboard renaming, switching cards without corrupting the next card, direct title double-click, Enter, Undo/Redo, explicit Edit, immediate tab change and save/restart. Dossier, card appearance, viewer and foundation regression suites also passed. These focused checks extend the preceding milestone 25 gate; no new portable artifact was built.

## Milestone 26: Case Desk clarity and file workflows

November 17, 2026, local source on `codex/roadmap-local-implementation`. `npm run check` passed; `test-results/milestone26-full-check.log` ends with `FULL_CHECK_EXIT=0`. Syntax checks and `git diff --check` passed. No portable rebuild, commit or push was performed.

Four new domain checks verify exclusive native-granted folder creation and name validation; discovery/caching of 65 drafts with recovery distinction; active/locked-draft protection, recycling-failure rollback and discoverable restoration; and saved-draft archive markers surviving catalog pruning. Four Electron workflow groups exercise the actual production dialogs/IPC (without the legacy TH_TEST_DIR shortcut): compact three-row summary, 20-row pagination/search/filtering, discard cancellation and safe fixture recycling, guided destination preview and cancellation, readable child-folder creation, subsequent save without a picker, Ctrl+S reentry protection, purpose-based research/audience choices, missing-story guidance, real bundle export, explicit project.json opening and import review into a separate readable folder.

The nine original Case Desk domain checks and nine Case Desk Electron journeys also passed, retaining recovery, native folder/bundle drops, unavailable folders, project-lock behavior, workspace restoration and late-timeout cleanup. Their first-save and open actions now use the guided dialogs. The media regression likewise follows the guided save path and still verifies copied-media relocation/reopen and cancellation without losing the draft.

Visual inspection covered `test-results/case-desk-clarity.png`, `case-desk-draft-manager.png`, and `case-desk-save-dialog.png`. Small-window and reduced-motion checks remain in the Case Desk regression. Recycle Bin calls are replaced with reversible temporary-fixture moves in automation; native system appearance and user acceptance remain manual. [Scope and walkthrough](case-desk-clarity.md).

## Milestone 27: workspace appearance and Gilded Noir

November 17, 2026, local source on `codex/roadmap-local-implementation`. `npm run check` passed: `test-results/milestone27-full-check.log` ends with `FULL_CHECK_EXIT=0`. Expanded targeted appearance checks passed after the fixed-action-footer and metadata contrast refinements. `git diff --check` and syntax checks passed. No portable rebuild, commit or push was performed.

Three model tests verify all four theme palettes in both modes across the seven accents, theme accents and custom black/white/red/gray extremes. Generated accent text against canvas/surface/panel/selection and primary-button text meet a 4.5 contrast ratio; main text and muted text meet their tested thresholds. Validation, legacy preference migration, System resolution and display-only neutral card treatment are covered.

Four Electron workflow groups verify live Gilded Noir preview, custom accents and canvas modes, unchanged evidence fills/text/relationship colors, retained local video element/time, Cancel/Escape rollback without project writes, Apply/restart persistence, shared Case Desk styling, OS-mode changes, the quick light/dark shortcut, custom white accent, compact/reduced-motion layout, Reset rollback and media viewer palette. Apply/Cancel remain visible while appearance controls scroll.

Inspected screenshots: `test-results/gilded-noir-board.png`, `gilded-noir-case-desk.png`, `gilded-noir-appearance.png`. The requested concept is retained at `design/concepts/true-holmes/gilded-noir-poc.png`. [Guide and manual acceptance steps](workspace-appearance.md). User acceptance and packaged verification remain pending; milestone 26 was separately confirmed before this work.

## Milestone 28: connection workbench and clearer pins

November 17, 2026, local source on `codex/roadmap-local-implementation`. `npm run check` passed; `test-results/milestone28-full-check.log` ends with `FULL_CHECK_EXIT=0`. Five connection-domain checks and fourteen connection-editing/workbench Electron journeys cover exact targeting, reconnection/cancellation, transparent hit targets and hollow halos, pin size/visibility, toolbar scope/mixed values/reset/quick edits, validated/recent colors, draft/legend/future-preference rollback, inherited vs explicit override replacement, single-step Undo, remembered accordions, initial preview geometry, narrow footer, persistence and audience/offline pin layers. The complete development gate includes all prior feature suites and the 400-card / 200-connection check (466 ms load; 341 ms redraw/filter).

Runtime screenshots were visually inspected in Forest and Gilded Noir; see `test-results/connection-workbench-toolbar.png`, `connection-workbench-defaults.png` and `connection-workbench-noir.png`. Informational toasts no longer intercept canvas drags; actionable research alerts stay clickable. The media-reopen test explicitly waits for old card DOM detachment before checking new media readiness. Syntax and whitespace checks passed. No commit, push or portable rebuild was performed. User testing and packaged verification pending. [Scope and manual guide](connection-workbench.md); [GitHub milestone](https://github.com/treisland/true-holmes/milestone/18).

Milestone 28 was subsequently accepted by the maintainer's manual tests on November 17, 2026; packaged verification remains pending.

## Milestone 29: direct board editing, stacking and focus navigation

November 17, 2026, local source on `codex/roadmap-local-implementation`. `npm run check` passed; `test-results/milestone29-full-check.log` ends with `FULL_CHECK_EXIT=0`. Three new domain checks and ten Electron journeys cover native right-click, visible overflow and keyboard menus; anchored title/content/label editing; fast inspector disclosure persistence; optional semantic relationship types independent of style; placement-local ordering and stable multi-selection; buried-card resize/pin handles; saved story/offline stacking; Case Desk preview pixel order; native/YouTube/streamed-video replacement above 50 MB; invalid-link cancellation; retained source/graph identity; former research and saved-story coordinates; approval reset; camera-only Fit/Return; minimap pointer/keyboard/cancellation; legend spacing; narrow-window collapse/reopen; Undo/Redo and restart.

The 400-card / 200-connection gate passed: 496 ms load, 720 ms redraw/filter and 1250 ms minimap open plus drag. The full development gate also covers the existing media, privacy, narration, sources, intake, typography, Case Desk and theme workflows. Existing journeys now open collapsed controls through visible summaries and deliberately arrange/focus buried cards before interacting with covered content. Runtime screenshot `test-results/board-actions.png` was visually inspected. Syntax and whitespace checks passed. No commit, push or portable rebuild was performed. User acceptance and packaged verification pending. [Manual guide](direct-board-actions.md); [GitHub milestone](https://github.com/treisland/true-holmes/milestone/19).

## Context-menu flyout regression fix

November 17, 2026: replaced inline expanding context submenus with separate side flyouts. The root menu keeps its position and height; flyouts open right or flip left at the window edge and remain within viewport bounds. Only one submenu stays open. Hover transitions have a short grace period, and Right/Left/Escape preserve parent/child keyboard navigation.

Targeted `npm run test:board-actions`, `npm run test:media` and `npm run test:connection-editing` passed. New rendered assertions cover stable root geometry, actual right-edge invocation, both flyout directions, bounds, hover-to-choice activation, directional arrows and focus return. Screenshots `test-results/context-flyout-right.png` and `test-results/context-flyout-left.png` were visually inspected. Syntax and whitespace checks passed. No commit, push or portable rebuild performed.

November 17, 2026: the maintainer confirmed milestone 29 and the context-menu flyout fix pass manual testing. Their packaged verification remains pending.

## Milestones 30 and 31: Timeline and shared research workspaces

November 17, 2026, branch `codex/roadmap-local-implementation`. Full `npm run check` passed; `test-results/milestone30-31-full-check.log` ends with `FULL_CHECK_EXIT=0`. Six new model checks cover ordered/unknown/ranged event dates, shared claim identity across two boards, endpoint retargeting, independent appearance overrides, placement removal versus canonical deletion, explicit promotion and competing claims, one-to-three-degree traversal, reporting cycles and a 5,000-entity reporting chain, source backlinks, malformed references and audience exclusion of claim notes/citations/support IDs.

The new Electron suite verifies repeated event creation without leaving Timeline, inspector edits, record-only Evidence creation, title/status/tag/citation editing, disputed claims with contradicting evidence and source citations, rendering an edited claim on two boards, Network and Reporting hierarchy controls, source-citation event creation, placement-only removal, and save/reload with no renderer errors. Existing freeform connection journeys now navigate to Relationships and expand its explicit legacy connector section. The pre-existing unplaced-evidence navigation check passes with the retained No board appearance metadata.

Runtime screenshots `test-results/timeline-events-workspace.png`, `evidence-record-workspace.png`, `relationship-claims-workspace.png` and `relationship-network-dark.png` were visually inspected. The existing development regression gate covers board editing/flyouts, media, privacy, sources, intake, notes, typography, navigation, Case Desk, themes, performance and presentation. Syntax and whitespace checks passed. The packaged runner includes the new journey for the next portable build. No commit, push or portable rebuild was performed. User manual acceptance and packaged verification remain pending. [Manual test guide](timeline-and-relationship-workspaces.md).

## Expanded built-in feature sample

November 17, 2026, branch `codex/roadmap-local-implementation`. Case Desk Sample now creates the rich local feature demo as an independent managed draft, using the packaged `electron/sample-project.mjs` generator. The CLI generator reuses that module. Copied assets are generated before the sample opens; each sample has a fresh project identity and destination, and edited older samples remain unchanged.

The sample includes five canonical claims with competing/disputed reporting lines, supporting and contradicting evidence, period and source citations, a claim shown on two boards with a visual override, and a second-degree curator connection. It also includes three dated/disputed/unknown events, an unplaced cited evidence record, original local illustrations, selectable PDF/text, synthetic audio with markers/captions, Fit/Fill image placements, card typography, metal pins, fully attached freeform connectors, pinned/source-linked/archived notes, a paused watch and three saved story scenes. Sources contain matching fictional reporting details. A visible Start here card and pinned Notebook tour explain the features.

`npm run test:demo` and the full `npm run check` passed. `test-results/sample-expansion-full-check.log` ends with `FULL_CHECK_EXIT=0`. Model checks verify actual second-degree expansion, multi-board claim identity, isolated generation, copied asset bytes, research bundle round-trip and audience privacy. Case Desk journeys verify independent sample identities/edits, actual local asset files and populated disputed Relationships. Existing regression journeys that depend on the compact starter explicitly open that fixture; native media journeys account for pre-existing sample media and use an unclaimed record for type conversion. Runtime `test-results/sample-relationships.png` was visually inspected. Syntax and whitespace checks passed. No commit, push or portable rebuild was performed. [Sample walkthrough](expanded-sample.md).

## Image-to-entity cards

November 17, 2026, `codex/roadmap-local-implementation`. Images can be promoted in place to people, organizations or places, or assigned as an existing entity's portrait. Conversion preserves canonical/placement identities, source records, citations, geometry, pre-existing lines and detail pins; old audience image approval is cleared. Photo-first and compact profiles, placement-local image fit/crop, research-page thumbnails, canonical profile metadata and explicit shared-versus-board-only entity connection creation are included. Portrait replacement/removal retains entity/claim identities and original sources while recording obsolete detail pins/crops for review.

Four new model checks and three Electron journeys pass in `npm run test:entity-images`. They cover Person/Organization/Place conversion, bad input and source rejection, provenance/privacy, Undo/Redo, shared appearances, detail-pin preservation and replacement review, photo/compact/fit layouts, entity-to-entity drag creation/cancellation, empty board-only labels, actual generated portrait pixels on Evidence/Relationships/Network/inspector, the image viewer, role/alias edits, attaching a portrait without duplicating an entity, and restart. The full `npm run check` passed (`test-results/entity-images-full-check.log`, `FULL_CHECK_EXIT=0`); the focused suite was rerun after the final compact-layout fit-control guard and meaningful portrait fixture improvements. A legacy source lacking description is normalized to empty card text when added to a board, preventing an invalid-card save.

Runtime `test-results/entity-image-relationships.png` was visually inspected with actual generated portrait art. Syntax and whitespace checks pass. The sample's pinned tour documents the new actions. The packaged runner includes the new Electron suite; no commit, push or portable rebuild was performed. User manual acceptance and packaged verification remain pending. [Manual guide](image-entity-cards.md).

## Existing-image portrait chooser

November 17, 2026. The user accepted the base image-to-entity feature. The person-card and canonical Evidence portrait action now opens a searchable, keyboard-accessible thumbnail chooser of existing image sources, alongside Import new image. Search includes evidence titles and filenames; thumbnails load as they enter the scroll viewport. Reuse adds no source or evidence record, retains image-evidence citations, preserves the entity's photo/compact layout and original source field, and updates all appearances. Existing replacement review detaches obsolete detail pins and resets crops. Cancel/Escape and native import cancellation are no-ops.

The focused entity-image suite passes five model checks and four Electron journeys, including citation-cap atomicity, unused sources, photo evidence, search/no-results, cancellation, canonical/board inspector entry points, no duplicate records, multi-board pixel changes, source preservation, review coordinates and reload. The existing people journey exercises Import new image through the new chooser. `test-results/portrait-existing-image-picker.png` was visually inspected. Full `npm run check` passed (`test-results/existing-portrait-full-check.log`, `FULL_CHECK_EXIT=0`). Syntax and whitespace checks pass. User manual acceptance and packaged verification remain pending. No commit, push or portable rebuild was performed. [Scope and manual tests](image-entity-cards.md).

November 17, 2026: the user confirmed all checks pass for the existing-image portrait chooser. Packaged verification remains pending.

## PG Sopranos project artifact

Created `release/projects/Sopranos-PG-2026-11-17` with 14 locally stored, visually reviewed character/publicity portraits, five boards, 20 entities, 33 evidence records, 28 canonical claims, 23 board displays, three Timeline entries, four story scenes and 38 attributed sources. An offline PG digest and pinned tour separate verified connections, simplified organizational interpretations and broadcast chronology. No mature clips, dialogue or later-series outcomes are included. Source/portrait credits and a native `.thbundle` accompany the editable project.

Strict schema, saved-project round-trip and bundle validation passed (15 bundled assets). The dedicated Electron verification opens all local portraits, Relationships/Network/reporting views, all sources and the offline digest, Timeline, pinned tour and four story scenes with no renderer errors. Text was screened and the portraits, household and Relationships screenshots visually reviewed. Verification evidence is saved with the project in `verification.json`. No application runtime change, commit, push or portable rebuild was needed.

## Milestone 32 local candidate — November 17, 2026

Prior work checkpoint: `6051ecf`. Branch: `codex/notes-voice-and-evidence-lifecycle`. Runtime source: `ed7138c13426282ea66afc8749b0f561abc2a39c`. Full source gate (`npm run check`) passed with exit 0; all **31 packaged suites** passed against the rebuilt Windows portable app. Reports: `test-results/notes-lifecycle-check.log`, `test-results/notes-lifecycle-packaged-check.log`, `test-results/packaged-verification.json`.

Portable application: `release/True Holmes-win32-x64/True Holmes.exe`; keep the entire output folder together. Run development mode with `npm start`. App archive SHA-256: `2a160d1c7f1e18a467c48005276f25f51837fe3d0d25865aeb9a29cd1f937825`. The build manifest and verification report agree on the source and archive hash; no runtime source changes were present at build time.

[Scope, upgrade notes and manual checklist](notes-voice-and-evidence-lifecycle.md). Voice-note playback/context/timestamps/pins, restart, confirmed note/evidence deletion, archive/restore, protected orphan review, actual file purge, stale reviews, save-failure recovery and linked originals inside assets are covered. Manual user acceptance remains pending; the milestone stays open. No branch push or PR was requested.

## Milestone 33 local candidate — November 17, 2026

Branch: `codex/audio-and-person-evidence`. Baseline `507e6ab`; verified runtime source `79b02b410bccabaab06bc258a20550aedbcfd153`. Full `npm run check` passed; final association normalization passed focused model/Electron and demo checks. All **32 packaged suites** passed on the rebuilt Windows portable application. Reports: `test-results/person-evidence-full-check.log`, `test-results/person-evidence-packaged-check.log`, `test-results/packaged-verification.json`.

App archive SHA-256: `5dbc2888703f03c8a486161d5fdb5f6525e08c3b6858570ca240b16022ef266a`. Build manifest and packaged report agree on the source and archive hash, with no runtime source changes at build time. Run `release/True Holmes-win32-x64/True Holmes.exe` from its complete output folder, or `npm start` in the repository. [Feature scope, concepts and manual checklist](audio-and-person-evidence.md). User acceptance remains pending; no branch push or PR was requested.

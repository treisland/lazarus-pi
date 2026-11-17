# Local validation history

The sections below record earlier builds. Their counts and limitations are historical; the final alpha.2 candidate record at the end supersedes them. Current manual acceptance uses [the roadmap walkthrough](manual-test-roadmap.md).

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

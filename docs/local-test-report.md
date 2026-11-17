# Local alpha validation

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

## Alpha limitations

See README.md for the complete list. Particularly: one board; no separate reusable placements; views use current card geometry; audience output is text/relationships/citation labels, without original media; complete research bundles include private content; no nested folders, transcription, cloud, CI, updates, or audience export package.

## Add Evidence menu update

Implemented the grouped icon menu, matching sidebar/card icons, mouse dismissal, keyboard navigation, and light/dark styling. Five additional local Electron journeys cover menu structure and all eight types; arrow/Home/End/typeahead navigation; Escape/Tab focus restoration; pointer and keyboard activation; and short-window scrolling. The existing 14 document/storage tests and 12 application journeys remain part of npm run check. No CI added.

# Local testing: milestones 20–23

Branch: `codex/roadmap-local-implementation`. Run `npm start` from the repository. These changes are in the local source tree; the previous portable executable does not contain them. Use a copy of an investigation for acceptance testing. No GitHub milestone has been closed by this work.

## 20 — Notebook and voice notes

1. Open a project with existing notebook text. Confirm it appears as the first note. Create a second note, edit its title/text, use Markdown/checklists/evidence links, then search, pin, archive and restore it.
2. Open a local interview source, seek to a recognizable time, and choose Take note. Write in the dock, record a short voice note, then Stop. Confirm the clip saves automatically and plays inline.
3. Select text and create a private excerpt card. Follow its full-note backlink and original interview context. Confirm the source opens at the captured time.
4. Save/restart. Confirm the note, clip, context and excerpt remain. Present/export a story containing surrounding evidence: note text, voice clips and private excerpts must stay absent.

## 21 — Evidence Dossier

1. Select image, video, text and person cards. Confirm title/status/context update without stale content. Open the viewer and use a page/time citation.
2. Edit content/tags/status/source. Switch immediately between Details, Connections and Appearance, and between cards. Confirm edits persist. Adjust card dimensions and color under Appearance.
3. Drag the panel divider; focus it and use Left/Right arrows. Restart and confirm width/tab preference. Try both themes and the smallest supported desktop window.
4. Inspect Privacy & presentation. Changing review status must not approve media. Test duplicate/reuse, remove this placement and delete everywhere on disposable evidence; verify Undo and clearly different scopes.

## 22 — Source Library

1. Import mixed images, video, audio, PDF, text and links using Add source and source drop. Confirm cards wrap, titles stay readable, previews/placeholders match their type, and source-only import creates no board cards.
2. Combine search, type filters, Not on a board, Missing files and sorting. Try grid/list views. Relink a missing local file and confirm its thumbnail and availability update.
3. Single-click selects; double-click previews. Edit metadata, copy a full URL/filename, and restart. Details/Used by tabs support keyboard arrows.
4. Choose a destination and Add to board. Verify citations and card type. Reuse that evidence on a second board; Used by must show both appearances and navigate to the selected one.

## 23 — Connections, defaults and Pins & Yarn

1. Draw to each top/right/bottom/left pin at different zoom/pan positions, including overlapping cards. The highlighted target must equal the committed endpoint. Empty drops and same-card connections must cancel. Test Esc and pointer cancellation.
2. Select a line and drag either endpoint to another card/junction. Verify notes, citations and identity survive, then Undo/Redo. Inspect and repair a retained legacy loose/self connection.
3. Add multiple manual bends, drag them, use arrow keys (Shift for larger movement), remove one with Delete, and reset to Auto. Move cards and confirm manual bends stay in place while endpoints follow.
4. In Pins & lines, try Minimal and Pins & Yarn; every style, color, thickness, arrow and pin choice; and an optional legend. Customize one line color, change defaults and confirm the override stays. Reset a property, batch-edit selected lines, then test Apply to all including overrides and Undo.
5. Save defaults for new boards and create a board. Existing boards must retain their own defaults. Add image/PDF detail pins, resize cards, and verify pins track the actual displayed content.
6. Save a story layout, present and export offline. Verify line/pin appearance and independent saved bend geometry. Save/restart and inspect the graph again.

## Local checks

`npm run check` runs the combined development gate. Focused suites are `npm run test:notes-workspace`, `npm run test:dossier`, `npm run test:source-library` and `npm run test:connection-editing`. Physical microphone/device, subjective contrast and touch/pen acceptance remain maintainer checks. Packaging is a separate verification step.

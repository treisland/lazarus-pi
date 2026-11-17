# Maintainer acceptance — 1.0.0-alpha.1

Manual acceptance is pending. Automated evidence is recorded separately.

1. Check out codex/research-story-foundations, run npm ci, install the Electron runtime, then npm start.
2. Use a copy of an existing alpha investigation. Save it, confirm legacy-v1.json exists, close/reopen, and check connections/citations.
3. Create a second board and reuse an item. Change its content on either board. Move/resize one appearance and confirm the other stays put.
4. Remove an appearance; confirm the evidence remains reusable. Undo. Separately inspect the confirmation for Delete evidence everywhere.
5. Create a folder, assign a board through Board settings, and switch boards.
6. Save a story view. Move research cards, then check that the saved composition remains fixed. Refresh the layout explicitly.
7. Adjust frame values, transition and highlight. Test reveal order, pan/zoom exploration and Return to saved view.
8. Import an image containing only shareable pixels. Attach it to an image card; check that it is absent from audience output until approved. Change the source file and confirm reapproval is required.
9. Present on a second display if available. While presenting, mark evidence private in Research and verify that it disappears from the audience window.
10. Import a text file and PDF. Select passages, create excerpts, follow their citations, and return to the prior research position. Check a multi-page PDF citation reopens the correct page.
11. Import audio, set a start/end range, create an excerpt, and preview it again. Check the saved range and citation. Pasted preview transcripts are session-only.
12. Create an event with an approximate date range. Inspect Timeline, then turn selected notebook text into a private card.
13. Drag a connection between pins; try an elbow and a manual bend. Check Undo/Redo and save/reopen.
14. Export/import a complete research bundle and check shared evidence, media, layouts and citations. Treat the bundle as private.
15. Report defects with steps, expected/actual behavior and screenshots. Test actual audio output, screen readers, reduced motion, display disconnects and clickers separately from automated claims.

# 32. Voice-note discovery, Notebook timestamps and evidence lifecycle

[GitHub milestone](https://github.com/treisland/true-holmes/milestone/20) · Branch `codex/notes-voice-and-evidence-lifecycle` · Baseline commit `6051ecf`.

## Included behavior

- Notebook shows Created and Last edited dates, recording dates, Recently updated / Newest created / Title sorting, and All / Voice / Pinned filters. Linked evidence names appear in the library.
- A card's **Notes** tab offers Take note, Record voice note, linked notes and playback. Notes use canonical evidence identities, so their context survives moving or reusing a card. Unplaced evidence has the same actions in its inspector.
- Saving a recording shows Play and Open note actions. Cards show a microphone badge and recording count for active linked voice notes. The compact player offers Open full note, Record voice note and per-card pinning. Unpinning keeps the note linked and discoverable. Archived notes remain in Notebook's archived list.
- **Remove from this board** retains canonical evidence and sources. **Archive evidence** retains its placements and references while hiding it on the active board and Timeline. Evidence has Active / Archived / All filters and Restore. Saved stories keep their deliberate compositions.
- **Delete evidence everywhere** confirms the affected board placements, connections, claims, story views, linked notes, bookmarks and research references. It removes placements/claims and detaches note references; source files and note text remain. Undo restores the document state.
- Notebook also offers **Delete note…**. Confirmation explains that existing excerpt cards remain private and recordings remain private source records until separate cleanup. Deleting the last note creates an empty replacement editor.
- **Review unused evidence…** shows candidates and protected records with reasons. Nothing is preselected. Placements, claims, notes (including Markdown links), citations/source provenance, stories, bookmarks and research protect records from bulk cleanup. Individual Delete everywhere remains available for deliberate removal.
- **Clean up copied media…** previews registered unused sources and unregistered copied files. Shared assets and any source referenced by evidence, portraits, citations, notes, relationships or narration are protected. Linked originals are excluded, even when they live inside the assets folder. Unresolved linked-file permissions must be restored before cleanup can establish which files it owns. A native confirmation is required for physical removal.
- Purging rechecks the saved project and selected files. It writes a valid cleaned project and recovery snapshot before unlinking files, then resets renderer Undo history. Failed physical removals remain discoverable as unused files on the next review. Ordinary evidence deletion never physically removes files.

## Upgrade and testing

Use a fresh Sample or a copy of an investigation folder for acceptance testing. Existing schema 3 projects and legacy Notebook text remain supported; the legacy text becomes the first note. The portable application runs from its complete output folder. Purging selected copied media intentionally replaces the previous recovery snapshot and clears Undo; keep independently retained backups separate from that operation.

## Manual acceptance

1. Select a person card, open **Notes**, and record a short clip. Stop recording. Use **Play** and **Open note** from the saved notice. Check the note's linked person and Created / Last edited / Recorded dates.
2. Close the note. Click the card's microphone count. Play the clip, pin/unpin it, open the full note and record another clip. Confirm the count and pin marker update. Reuse the person on another board and confirm the notes remain available.
3. In Notebook, test Voice and Pinned filters, search, all three sort orders, archive/restore, and title/content edits. Restart and check text, timestamps, links, recording playback and pins.
4. Cancel Delete note, then confirm it. Check Undo and confirm retained excerpts/recordings remain private. Confirm deleted notes are absent after restart.
5. Remove a card from its board. Verify its evidence remains in project-wide Evidence. Archive another record; check Archived/All filters, Restore, and that the board/Timeline hide archived records. Confirm a story still retains its saved composition.
6. Delete a record used on multiple boards and in a claim/note/story. Read the impact summary, cancel first, then confirm. Verify sources and note text remain, affected claims/placements disappear, links detach and Undo restores them.
7. Review unused evidence. Check that unplaced referenced evidence is protected, no boxes are preselected, and selected unused records can be deleted after confirmation. Undo.
8. Import a disposable media file, then remove its evidence everywhere. Open copied-media cleanup. Cancel the native purge confirmation first and verify the file remains. Purge the selected copy and verify it disappears, Undo is cleared, and restarting/recovery cannot restore a reference to it. Check a shared image and a linked original stay untouched.

## Verification

Focused commands: `npm run test:notes-workspace`, `npm run test:evidence-lifecycle`. Full source gate: `npm run check`. Source `ed7138c` passes the full source gate (`test-results/notes-lifecycle-check.log`, exit 0). The rebuilt portable Windows application is in `release/True Holmes-win32-x64/True Holmes.exe`. All 31 packaged suites passed against source `ed7138c` (`test-results/notes-lifecycle-packaged-check.log`, `test-results/packaged-verification.json`, exit 0). User acceptance remains pending.

[Card voice-note concept](../design/concepts/true-holmes/linked-card-voice-notes-poc.png) · [Notebook timestamps concept](../design/concepts/true-holmes/notebook-timestamps-poc.png).

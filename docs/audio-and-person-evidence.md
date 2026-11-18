# 33. Audio attachments and person-focused evidence

[GitHub milestone](https://github.com/treisland/true-holmes/milestone/21) · Branch `codex/audio-and-person-evidence` · Baseline `507e6ab`.

## Audio attachment

Use **Attach audio…** in a card's Notes tab, its context menu, or the canonical Evidence inspector. Choose an existing source or **Import audio file**, select **Audio evidence** or **Private voice note**, optionally enter a title, and choose whether to pin playback. Import settings are collected before the native picker; selecting a file completes the attachment. Canceling the picker or attachment dialog creates no evidence record.

Existing sources are reused. Audio evidence has a canonical record and retains its source/citations; attaching that source to another person reuses the record. An optional title applies to new evidence or a new note, while an existing record keeps its title. Pin/unpin is independent of association. A pinned music badge plays evidence audio; microphone badges continue to expose private voice notes. Unplaced records can be attached and associated without creating a board placement.

Imported private audio belongs to a private Notebook note. Existing public sources reused in a private note keep their original source privacy; the note stays private. A private recording cannot be converted to public evidence by switching attachment modes. No audio is automatically approved for audience delivery. Import dates are distinct from recording dates.

## Associated evidence

From a person card choose **View associated evidence** or use its context menu. The Evidence page also has an entity chooser, including organizations and places. A removable focus and a breadcrumb identify the entity. Search and type pills cover notes, audio, images, videos, documents/links and relationships; review state and archived-record filters refine the results. Focus, search/type and scope preferences persist locally for that project.

**Associate evidence** offers existing canonical evidence and source records. Choosing a source creates or reuses its canonical record and keeps the original file. **Associate with…** in Evidence/Source inspectors, result cards and Notebook supports multiple entities. Remove an association by unchecking its entity. Existing person-card supporting-evidence links remain visible and removable. Freeform lines and name mentions do not create associations.

Direct associations are the default. **Include relationship evidence** adds supporting/contradicting evidence and citations for claims involving the chosen person, together with notes linked to that evidence. It does not expand into the other person's entire evidence collection. Each result explains why it appears. Relationship claims are directly listed without that expansion; their supporting records require the toggle. Board locations and Show/place actions retain shared canonical identity.

Associations and audio pins are validated and cleaned on deletion. Associated evidence is protected from bulk unused-evidence cleanup. Undo/Redo restores document associations; ordinary deletion never removes source bytes. Replacing audio with another media kind clears incompatible audio pins while retaining applicable entity associations. Duplicating a pinned person preserves playable copied attachments.

Fresh **Sample** investigations demonstrate an associated illustration and pinned calibration audio on Eleanor Hayes. Existing user investigations and previously created samples are preserved.

## Manual acceptance

1. Open a fresh Sample. Select Eleanor Hayes, open Notes, and play the pinned audio. Open View associated evidence and compare direct results with Include relationship evidence.
2. Attach an existing audio source to a person. Cancel once, then attach as Audio evidence with pinning. Play the music badge. Unpin and confirm the association remains.
3. Attach that source to a second person. Check that Sources has one source and both people show the same evidence record. Edit its title and verify both views update.
4. Import an audio file as public evidence, then import another as a Private voice note. Confirm the original files remain, copied bytes play, titles are retained, and no audience approval is granted.
5. Select a private recording in the attachment chooser and try Audio evidence. Verify it is rejected and the recording remains private. Use Private voice note to reuse it deliberately.
6. Associate an existing photo/document/video source through Associate evidence → Sources. Confirm no file copy and no automatic board placement. Show/place the evidence deliberately.
7. Associate a note with two people from Notebook. Filter each person's evidence by Notes and Audio, search, switch review state and include archived records. Verify reasons and board locations.
8. Remove one association, Undo/Redo, delete a referenced record and Undo. Verify other associations and shared source files remain valid. Review unused evidence and check associated records are protected.
9. Restart. Confirm associations, audio pins, private playback and focus preferences persist. Test with a fresh sample or copied investigation folder; keep the complete portable output folder together when running it.

## Verification

Focused command: `npm run test:person-evidence`. Full gate: `npm run check`. Full local gate passed (`test-results/person-evidence-full-check.log`, exit 0). Final association normalization additionally passed focused model/Electron and demo checks. All 32 packaged suites passed for runtime source `79b02b4` (`test-results/person-evidence-packaged-check.log`, `test-results/packaged-verification.json`, exit 0). Portable application: `release/True Holmes-win32-x64/True Holmes.exe`; development command: `npm start`. User manual acceptance remains pending.

[Audio attachment concept](../design/concepts/true-holmes/attach-existing-audio-poc.png) · [Focused evidence concept](../design/concepts/true-holmes/person-associated-evidence-poc.png) · [Image generation prompts](../design/concepts/true-holmes/audio-and-person-evidence-prompts.md).

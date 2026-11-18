# Milestone 20: Notebook and on-board voice notes

Status: implemented locally, automated regression checked, and user accepted November 17, 2026. Packaged verification for these changes remains separate.

Notebook now contains individual searchable notes with autosave, pinning and archive/restore. Existing notebook text becomes the first note without losing Markdown, checklists or evidence links. Notes retain stable identities across saves.

Use **Take note** on an evidence card or source preview to open the docked private editor. Its context links retain the evidence/source and current page or timestamp. Linked evidence lists related notes. **Open Notebook** expands the same editor; closing the dock retains its contents.

**Record voice note** uses the microphone permission flow, elapsed timer and visible Stop control. Stopping saves the clip locally into the note and provides inline playback. Source/interview recordings remain under Add evidence. A private voice clip is excluded from the public Source Library, narration choices and audience media approval.

Select note text and use **Create card from selected text** to place a private excerpt with a backlink. Notes, private voice sources and excerpt identities are excluded from audience projection even if an ordinary private flag is cleared.

Archived notes remain restorable. Notes retain unavailable context links after linked evidence/source deletion. Voice sources cannot be deleted while owned by a note. Bounds and compatibility details are in [schema policy](schema-policy.md).

[Manual testing](manual-test-20-23.md) · [Verification record](local-test-report.md#milestones-20-23-local-implementation) · [POC](../design/concepts/true-holmes/board-notes-and-voice-poc.png)

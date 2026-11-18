# Roadmap build — local manual acceptance

This guide checks the integrated local release against all 15 milestones. Automated checks establish reproducible behavior; your observations establish usability, actual speakers/microphones, display hardware and acceptance. Record the branch, exact commit, Windows version and executable path with your results.

## Prepare a fresh, editable investigation

1. Pull the implementation branch supplied with the build and run `npm ci`. For a ready-to-explore local copy, run `npm start` and choose **Case Desk → Open sample**. Open **Notebook → Start here · feature tour**. To generate a separate project folder instead, run `npm run demo`.
2. The command prints a new `release/demo/Harbor-<UUID>` project folder. Run `npm start`, choose **Open project** on Case Desk (or **Open project folder** in the project menu), and select that folder. For the portable build, run `release/True Holmes-win32-x64/True Holmes.exe` and open the same folder after closing the development app.
3. The generator refuses an existing destination. To specify a new folder or also create a private research bundle, use `npm run demo -- --output "C:\path\to\new-Harbor-copy" --bundle`.
4. Keep a second fresh demo for destructive/recovery tests. Do not open the same project for writing in two app instances.

The Harbor investigation, people, quotations, dates, portrait, documents and harbor illustration are fictional. Its audio is an eight-second synthetic calibration tone, **not speech or witness testimony**. The research watch is paused; its inbox finding was generated locally, and no network retrieval was performed. Images and narration begin unapproved. Nothing in this fixture establishes a real-world claim.

The demo contains three boards: **Harbor investigation**, **Media & excerpts**, and **People & places**; nested folders, shared evidence, a section, shared junction, image-detail pin, fully attached freeform lines, tags, bookmarks, pinned/source-linked/archived private notes, canonical claims with supporting and contradicting evidence, a shared claim displayed on two boards, dated/disputed/unknown Timeline events, an unplaced evidence record, two-page PDF, selectable text, playable tone, markers, caption cues, three story views and a paused research-watch inbox.

## 1. Reliability and alpha regression

- Change a title, move/resize a card, edit a relationship and save. Close/reopen. Expected: all edits remain, source citations still navigate correctly, and Undo/Redo work during the session.
- Use a copy of a schema 1 or schema 2 investigation if available. Open and save it. Expected: migration preserves evidence/source identities and attachments, uses the current schema, and retains the original-format backup as described in `schema-policy.md`. Never use an irreplaceable original for the first test.
- In a disposable copy, make two distinct saved title changes, then use **Restore previous save**. Expected: the previous valid state is restored after confirmation; the last saved state remains recoverable. Opening the same project in another writer must be rejected.
- Test cancelling native file/folder pickers and required-field dialogs without filling inputs. Expected: cancellation closes the dialog and creates no incomplete evidence.

Record malformed-file, disk-full and forced-termination testing separately; an ordinary reopen does not prove every power-loss scenario.

## 2. Evidence identity and multi-board reuse

- Edit **A reported open gate** on Harbor investigation; switch to Media & excerpts and People & places. Expected: reused appearances show the same content and tags.
- Move only one appearance. Expected: the others retain their independent position and size.
- Remove a single appearance, then reuse the existing evidence or Undo. Expected: canonical content and sources survive. Inspect **Delete evidence everywhere** separately; it must explain its broader effect and remove related references safely if confirmed.

## 3. Presentation framing and approved media

- Enter **Story**, step through all three views and chapters, use reveal/highlight, and inspect private presenter notes. Move cards and connectors in Research, then return to Story. Expected: captured composition stays fixed until an explicit refresh.
- Adjust framing, transition and reveal order; explore the preview and return to saved framing. Expected: controls are predictable and saved/reopened settings persist.
- The geometric image begins unapproved. Approve only after reviewing the whole image, then inspect the separate audience window. Expected: approved rendered pixels appear; original paths, metadata, notebook text, profile notes and unreviewed watch findings do not.
- Review narration in the **Media consent and synthetic tone** view. It is a calibration tone, not a narrator. Test start/end, delay, volume and automatic/manual playback using the integrated narration controls. Audience playback requires explicit content-bound approval.
- If audience export is available in this build, export to a fresh folder and open it offline. Expected: only approved public material is included; private research and originals remain excluded. Test changed linked media: it must require reapproval rather than presenting changed bytes under old consent.
- With a second monitor, verify window placement, fullscreen, display disconnect and keyboard/clicker navigation. Note actual audio-device behavior separately from fixture playback checks.

## 4. Source previews, excerpts and navigation

- Open **Fictional oral history** in Sources. Select a passage and create a cited quote. Expected: literal selectable text, correct source identity and a useful locator.
- Open **Fictional harbor register · 2 pages**. Turn to page 2, select text and create a quote. Follow its citation. Expected: page 2 reopens, and Return to research restores context.
- Inspect the geometric image and synthetic tone. Try an unavailable linked file in a disposable project and use Locate/relink. Expected: actionable errors, no arbitrary file access, and no duplicated source on ordinary excerpt creation.

Scanned-PDF OCR and unsupported formats are not established by this selectable-text fixture.

## 5. Advanced connectors and pins

- Inspect **reports**, the shared **Time discrepancy** point, **gate detail** and **Unresolved lead**. Expected: shared junctions, normalized image-detail attachment and free endpoints remain editable after save/reopen.
- Create another edge from a shared point. Change endpoints, labels, notes, citations, color, yarn/clean/dashed/elbow style, arrows and bends. Test the keyboard alternative to dragging.
- Move/resize cards, drag the section by its title/grip, resize it, and use **Fit boundary to members**. Collapse/expand the section. Expected: group membership and relationship identities persist; external connections remain understandable.
- Duplicate a connected selection, Undo, and delete a junction. Expected: independent identities and reference-safe behavior. Dense-board routing has a bounded fallback; record obscured routes rather than assuming automatic routing is always optimal.

## 6. Audio research and narration

- On Media & excerpts, play **Calibration tone excerpt · 1–2 seconds**. Expected: audible generated tone bounded to the saved range.
- Preview the source. Expected: a decoded waveform, two saved markers and two timestamped caption cues. Seek with the keyboard control, add/remove a marker and Undo/Redo.
- Click a caption timestamp and create a quote from a cue or selected transcript text. Expected: the source and exact time range survive navigation, save/reopen and bundles.
- Import a local TXT, SRT or VTT transcript. You can use `calibration-transcript.srt` in the generated project folder. Edit/paste text and navigate away. Expected: the transcript is persistent private research, not session-only text or automatic transcription.
- Choose **Record audio** in Sources. Cancel the explicit microphone prompt; then retry, allow access, record a short real sample, stop, review and save. Expected: microphone-only capture, real playable WAV media and a private audio card. Cancel during recording and verify that the microphone indicator turns off and no placeholder/source is saved. Test denial/unavailable-device messages.
- Record narration for a story view and test its schedule/approval. Verify that switching views stops local previews and that private research audio cannot be approved for audience delivery.

Microphone capture is limited to five minutes. Waveform decoding supports recordings up to ten minutes; longer supported recordings retain native playback/transcript tools. Physical-device behavior still requires this manual test.

## 7. Organization, folders and timelines

- Inspect Archive and its nested Sources & media folder, move a board through settings and rename a folder. Expected: navigation changes without duplicating or losing evidence.
- Use all three bookmarks and back/forward navigation. Expected: board, appearance selection and saved viewport restore correctly.
- Open Timeline. Expected: **Gate closing · disputed time** preserves its range and disputed status rather than inventing a precise timestamp.
- Apply type/state/privacy/date filters alongside tags, test board/project scope and Clear all. Expected: scope and counts are explicit; filters do not change stored evidence.
- Inspect section membership checkboxes. A card inside a drawn outline is not automatically a member; deliberately adding/removing it must update the section count and retain the card.

## 8. Linked notes and writing

- Open Notebook and switch to Preview. Expected: headings, emphasis, code and checklists render safely; **the witness account** and **the written register** navigate to canonical evidence.
- Toggle a checklist, rename linked evidence and revisit the notebook. Expected: stored Markdown and stable internal links remain valid, with Undo/Redo.
- Create a private card from selected notebook text. Expected: it stays excluded from audience output until its privacy is deliberately changed. Literal HTML/script-like text must remain text.

## 9. Desktop distribution, recovery and performance

- Run the rebuilt portable Windows executable, open the demo, exercise image/audio/PDF preview and close/reopen. Expected: no development server or repository runtime path is needed for ordinary use.
- Export/import a complete research bundle into a fresh folder. Disconnect networking and repeat local source, board and Story workflows. Expected: copied assets, shared evidence, captions, markers, notes and saved layouts survive offline.
- Test missing linked media, an externally modified project and recovery/conflict messaging using disposable copies.
- If a large-board fixture/benchmark is supplied, test selection, movement, pan/zoom and connector responsiveness separately from this small demo.

This local handoff is unsigned portable Windows software. Signing, installers, update services and other operating-system/device acceptance require their own configuration and evidence; do not mark them verified from this test.

## 10. Engineering workflow and full SDLC

- Record the exact commit and use the documented local verification/package commands. Compare the implementation ledger with the test report and outstanding limitations.
- Expected: reproducible local checks, migration policy, reviewable changes and a manual acceptance record. CI and protected release automation remain deferred under the current instruction.

## 11. Future connected research

- Review `connected-research-plan.md`. Expected: clear future boundaries for sync, collaboration, browser capture and optional AI.
- There should be no implied cloud account, automatic upload, hosted background monitor or undisclosed AI request in the local demo. This milestone is a planning deliverable, not a claim that those future services are implemented.

## 12. Person-of-interest and hierarchy boards

- Open People & places. Inspect Eleanor's geometric portrait, alias, role, state, linked evidence and private profile notes. Inspect Harbor Authority as an organization and East harbor gate as a location.
- Inspect confirmed/unverified relationships and supporting citations. Expected: certainty is conveyed by text and line style as well as color.
- Switch Freeform → Hierarchy → Freeform. Expected: the deliberately cyclic/disputed reporting links and multiple parents stay present; identities, cross connections and supporting evidence are retained. Edit the hierarchy, switch away/back and test Undo/Redo.
- Search aliases and filter entity/certainty types. Check keyboard inspection, both themes and the relationship legend. Private profile notes must remain absent from audience output.

## 13. Polished tagging and tag management

- Open Tag manager. Search Witness accounts; sort by name/usage/recent; inspect unused and archived tags. Expected: project-wide counts refer to evidence, not duplicate appearances.
- Rename/recolor a tag, edit its description, archive/unarchive it and inspect chips across boards. Archived tags retain assignments while leaving ordinary suggestions.
- Add/create tags with Enter, remove with an empty-field Backspace, clear with Escape, and bulk-edit a multi-card selection. Expected: shared/partial assignments are clear and unrelated tags remain.
- Review a merge's affected evidence, merge, delete and Undo/Redo. Test Match any/all, exclusions, untagged, project scope and Clear all; save/reopen and export/import.
- When testing legacy freeform data, compound text stays intact for explicit review instead of silently guessing delimiters. Organizational tags stay out of audience output by default.

## 14. Automated research and alerts

- Keep the demo watch paused for the offline tour. Inspect its generated finding and run history. Expected: the UI explicitly says it is a local fixture, not a real retrieval.
- Review/edit/approve that finding. Expected: a cited source-backed card is created once and Undo/Redo works. Remove its sole appearance, then restore it from the approved finding. Expected: existing canonical evidence is reused without duplicating sources.
- For a deliberate live test, create a separate watch using a public RSS feed or page you choose. Verify include/exclude keywords, board/claim context, manual run, last/next checks, pause/resume and the inbox/digest link.
- Repeat an unchanged check. Expected: no duplicate finding/notification. For a page you control, change meaningful text and inspect useful previous/current context; cosmetic markup alone should not repeatedly alert. Two watches discovering the same item should retain both associations without duplicating accepted evidence.
- Edit a watch while its request is running, switch projects, and try offline/rate-limited/unavailable sources. Expected: stale results do not enter the wrong configuration/project; errors are distinct from no updates; prior findings survive.
- Expected limits: per-run request budgets include redirects; the deadline includes DNS and active requests. Text comparisons accept at most 100,000 normalized characters per page/feed item, with up to 2,000,000 snapshot characters per project. Oversized sources/storage budgets produce actionable errors rather than silent truncation.
- Keep credentials out of watch URLs. Private/loopback destinations and unsupported schemes must be rejected. Fetched text must never execute page code or instructions.

Monitoring runs only while the desktop app and project are open. A missed schedule produces a bounded catch-up, not a request storm. Closed-app monitoring, hosted delivery, provider accounts, news discovery and AI interpretation remain separately scoped.

## Record acceptance

For each milestone record **pass / fail / not tested**, the exact action and expected/actual result. Include screenshots, relevant source format/duration, privacy state and whether you used development or packaged software. Keep physical audio, microphone permissions, screen-reader behavior, reduced motion, second-display/clicker behavior, filesystem fault injection and external live integrations explicitly separate from automated fixture results.

## 15. Case Desk start screen

- Start with a fresh application profile. Expected: New, Open and Explore sample case are prominent; no empty recent-project cards. Use the keyboard to reach every action and inspect the layout at the minimum window size.
- Open the generated Harbor project, change the selected board and viewport, then return to Case Desk from the project menu. Expected: its real board thumbnail, project name, folder location and last-opened date appear. Resume restores the saved workspace.
- Pin a recent entry, search by its name, close/reopen, and remove it from the list. Expected: pins persist, search is clear, and removing a recent entry never deletes its project folder or files.
- In a disposable copy, move a recent project's folder. Expected: an unavailable state offers Locate and Remove; Locate updates the saved path after selecting the intended investigation.
- Try New/Open and folder/bundle drop with unsaved work, cancelling prompts and testing a project locked by another process. Expected: existing work and locks remain protected and errors stay actionable.
- Explore the sample twice. Expected: independent editable copies; changes in one do not alter the other. Start a recoverable draft and restart; its recovery notice identifies and opens it without overwriting a saved investigation.
- Enable Reopen last investigation on launch, restart and verify restoration; then try an unavailable folder. Expected: preference persists and failure falls back to Case Desk with recovery actions. No network is required.
- Verify charcoal/ivory/red contrast, keyboard focus, small-window layout and reduced motion manually. Templates remain outside the initial Case Desk scope.

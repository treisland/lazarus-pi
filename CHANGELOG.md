# Changelog

## 1.0.0-alpha.28 — 2026-11-24

- Add Organization and Location cards. Fit newly added cards into view and size media placements to their content.
- Optimize connection routes, pin locations, and card spacing together in a preview before applying changes.
- Mark records as evidence from Boards, Evidence, and Sources with M. Find marked records in Evidence and navigate from a source to the records that use it.
- Use consistent selection bars and archive workflows in Evidence and Sources. In-app dialogs confirm permanent deletion and board removal.
- Open saved notes in read mode. Edit with the pencil, then save or cancel from the sticky Notebook action bar. Use the reading actions to create excerpts, work with Watson, or record a voice note.
- Press ? to open the grouped keyboard shortcuts guide. The browser companion uses Alt+Shift+W for Watson, Shift+K for investigation search, and Shift+P for the command palette.

## 1.0.0-alpha.27 — 2026-11-23

- Enable black-and-white photos and video in the workspace, with a per-item original-color override in the media viewer. Story and audience exports retain their own appearance.
- Gilded Noir adds deeper card shadows in dark mode and a warm, translucent style for board groups.
- Customize group background and border colors for the current board. Preview them with the same swatches, custom picker, hex inputs, and recent colors as Connection Defaults.

## 1.0.0-alpha.26 — 2026-11-23

- Browse nested board groups and authored ranks with the keyboard. Open groups with Enter, return with G, and jump to ranks with 1–9.
- Follow connections across groups, retrace your path, and see your place in the rank rail. Navigation cues use the desk audio mix and have an independent toggle.
- Try the three-rank East Gate Crew and linked roster evidence in a fresh Harbor Archive sample.

## 1.0.0-alpha.25 — 2026-11-23

- Enable Watson and Research by default for Docker deployments. Users can configure their own provider API keys in the browser.
- Let operators require a Watson or Research relay token independently. Show access-token settings only for services that require one.
- Hide the legacy Research access-token field when its service is unavailable.

## 1.0.0-alpha.24 — 2026-11-23

- Review actionable Watson connection failures and research watch errors from the workspace alert bell. Open the affected item directly from the alert.
- Find investigation actions in the Case menu and automatic link previews in Research settings.
- Present from the Story toolbar once the Story has a step.
- Updated the bundled office ambience.

## 1.0.0-alpha.23 — 2026-11-23

- Open and close Navigation and Details with short, reversible transitions. Board position and keyboard focus stay steady, and Reduce motion switches panels immediately.
- Press D from the board or supported investigation pages to toggle Details. The compact Evidence layout animates its record overlay.
- Open, close, widen, and narrow Watson without interrupting a streaming reply. The standalone browser Watson dialog also animates.

## 1.0.0-alpha.22 — 2026-11-23

- Customize desk audio on Windows and in the browser with a background music picker, track preview and shuffle, office ambience, and separate effects volume. Use the speaker button or Ctrl+Shift+M to mute the desk.
- Hear cues for board actions, source excerpts, Watson activity, and actionable alerts. Time-sensitive clips preload for faster playback.
- Press D on the board to toggle Details. Section boundaries expand when member cards move outside them, with the move and expansion in one Undo step.

## 1.0.0-alpha.21 — 2026-11-23

- Toggle card colors by type on desktop and web. Preview the theme, preserve individual accents, or apply it to every card on the board with Undo.
- Start open-source research from a card, evidence item, source, link, or selection. Preview the query or bounded crawl, save it, or approve a recurring job. Review findings with their URL, capture time, and originating request.
- Find the full feature inventory in the README, with links to workflow guides and browser deployment requirements.

## 1.0.0-alpha.20 — 2026-11-22

- Use browser-specific keyboard shortcuts from the board canvas or a focused card. Press N for Quick Note, / for investigation search, > for the command palette, or ? for Watson.
- Use browser-native shortcuts for page saving, zoom, and window actions. Lazarus PI lists the applicable bindings in its menus and keyboard help.
- Use visible Full screen and Close audience controls during Story presentations.

## 1.0.0-alpha.19 — 2026-11-22

- Run the browser app with Docker Compose on Linux or WSL2. Use an HTTPS proxy for a shared or remote deployment.
- Configure Watson and Research providers in each browser profile, including OpenAI, Brave, and Firecrawl. Browser access tokens survive a refresh in the same tab, and Research Search exposes its time window on the toolbar.
- Transfer investigation bundles between Windows and the browser. Browser workflows include local case recovery, Watson draft and citation review, Research Jobs, and audience exports.

## 1.0.0-alpha.18 — 2026-11-22

- Use filters fitted to each workspace, with removable filter chips and result counts. Filter the Evidence list or Notebook library while keeping the selected record or open note available.
- Hide connections when board filters hide their attached cards. Clearing the filters restores the connections.
- Use the aligned Sources filter menu and delete unused sources from the source menu. Deletion keeps the original file and supports Undo.

## 1.0.0-alpha.17 — 2026-11-22

- Use the Watson Context pill to attach material from Boards, Sources, Evidence, and Notebook. Review scope, private material, and links that will fetch before sending. Press **Shift+Enter** to send a chat message.
- Keep working while Watson drafts. Review from another board, see when a cited source has changed, and open an applied question directly in Evidence.
- Open Watson Drafts to review supporting passages, resolve blocked proposals, and stage unanswered items as open questions. Revisit saved chats in the same case.
- Edit and play fullscreen briefings with a soundtrack and captions. Download an offline briefing, narration audio, or captions.
- Add images and videos directly to evidence cards, reuse sources, and choose whether to keep a YouTube start time. Each card shows one media slot with placement-specific fit controls.
- Assess source trust and configure Research Jobs to use verified or minimum-rated sources, or to limit discovery by publisher. Review saved searches, captures, and proposals in Research.
- Filter cards without leaving the board. Use Enter to create a named case, save it to a folder, or apply an Evidence search.

## 1.0.0-alpha.16 — 2026-11-20

- Turn Watson answers into fullscreen briefings with an animated opening, findings, and closing. Show cited source exhibits, add optional ElevenLabs narration, and save briefings within the investigation.
- Preview evidence with **P**, fit the board with **Shift+F**, and browse linked evidence with the keyboard. Camera jumps highlight the destination and respect reduced motion.
- Use **Fit connected cards** to frame direct links, then **Return view** to restore the previous camera. Find sections across boards in the command palette, revisit recent locations through Jump history, and use the board breadcrumb to frame a section or board.

## 1.0.0-alpha.15 — 2026-11-20

- Preview Brave Web, Brave News, and Firecrawl Web results with freshness filters. Browse in List or Grid with publisher and YouTube previews. Save a result to Sources or add it to a job.
- Save approved-domain searches as monitors, see capture outcomes, and retry failed captures on subsequent runs. Use the schedule controls to manage recurring jobs and archive jobs you no longer need.
- Filter Jobs by review status, see the latest run at a glance, and expand issues or logs when needed. Review captures and proposals with clearer next actions.
- Explain when unchanged sources skip model analysis and let users explicitly check sources and reanalyze.

## 1.0.0-alpha.14 — 2026-11-20

- Rename Gumshoe to Watson and add contextual **Ask Watson** actions for saved web sources, evidence, notes, and claims. Chat shows attachments and the destination model before sending.
- Redesign Watson Chat with a compact composer, readable replies, a **Speak replies** toggle, and inline ElevenLabs permission that can be revoked in Settings. Keep per-answer playback, audio export, and Notebook audio.
- Preview generated cards and connections before applying. Default to a new board, surface pending reviews in one menu, explain blocked changes, and offer shorter retries or a model switch after partial replies.
- Fetch and refresh public web pages in Sources. Grid and List show progress and capture times. Saved text and available publisher thumbnails persist with the source, and Watson can cite captured excerpts.
- Add a dedicated workspace menu row, a searchable command palette, board spacing presets, previewable connection optimization, Select All, and pointer-centered wheel zoom. Opening another context menu dismisses the previous one.

## 1.0.0-alpha.13 — 2026-11-20

- Attach saved public web links directly from Gumshoe’s Evidence tab.
- Generate cited cards and descriptive, directional connections on the current board in one undoable action. Use the draft review workflow for changes to existing records.
- Save unverified proposals as open hypotheses for follow-up in Claims.
- Give GPT-5 more room to finish structured replies and expose model token usage in Run details.
- Find the new workflows in the Gumshoe guide linked from the README and Jobs guide.

## 1.0.0-alpha.12

- True Holmes is now Lazarus PI, with a magnifying-glass logo and Windows icon. Existing investigation folders and local drafts still work.
- Research bundle exports and imports use the new `.lpbundle` format.

## 1.0.0-alpha.10 — 2026-11-19

- Review existing connections after placing linked evidence. Search and select individual connections or all visible matches. Reuse shared claims and their citations, or copy board-only connections for independent editing.
- Duplicate a board from Board options or the board picker. Keep linked evidence, section layout, and card positions, with an option to include connections.
- Edit saved Case Desk covers with per-image Fit, Fill, zoom, and pan. Drag or use the arrow keys to adjust framing. New images default to Fit.

## 1.0.0-alpha.9 — 2026-11-19

- Browse existing evidence in a bottom tray with image, document, audio, and text previews. Search and filter by type, tag, or whether the item is already on the board.
- Drag evidence into place, add it with the keyboard, or place several linked cards in one undoable action. Jump to existing placements or send evidence to another board.
- Open and close the tray directly from the board. Choose Grid or Rows and a preview size. Portraits use the available space while keeping the whole image visible.
- New image cards and photo-layout portraits start fitted to the media, with a cap on initial card size.

## 1.0.0-alpha.8 — 2026-11-19

- Start a new case with an optional guide in Details. Add a question, bring in evidence, and connect it to the question.
- Navigate with a compact workspace header, a searchable board and folder picker, and investigation-wide search. Back restores the previous board view or research context.
- Review batch imports in Sources, reuse assets across boards and Story, and organize evidence with categories, tags, and a shared icon library.
- Drag a branch from an existing connection to a card, selected cards, or eligible section members.
- Group cases on Case Desk and customize folder covers using photos, cards, or saved board snapshots.

## 1.0.0-alpha.7 — 2026-11-19

- Build single-card presentations with Presenter + Card, Full-screen Card, and Presenter Only layouts. Reuse an evidence card with a different headline or caption.
- Edit steps beside the audience preview. Rehearse with private talking points and next-cue previews, then play recorded timings or hold for a manual cue.
- Style Story typography, colors, and image shapes. Show approved portraits, zoom into an image detail on cue, and switch on the OBS camera cutout.
- Try the full walkthrough in the Harbor sample. Audience captions fit without scrollbar controls.

## 1.0.0-alpha.6 — 2026-11-18

- Capture private witness statements and cited excerpts, then link them to claims with review notes and follow-ups.
- Review hypotheses with source-aware evidence weights, and see case-wide claim and hypothesis statuses in the Claims dashboard.
- Drop web links to fetch a page title and preview image. Reuse saved previews offline.
- Wrap board card titles and use **Fit to title** to reveal a long headline without changing the card's width or position.

## 1.0.0-alpha.5 — 2026-11-18

- Add List and Grid views to Evidence, with portrait and media previews, review filters, and a shared dossier for editing records and opening citations.
- Add bulk evidence status updates, tagging, archive and restore with Undo. Show which claims each record supports or contradicts.
- Create board connections in batches and review sourced relationship claims before applying them.

## 1.0.0-alpha.4 — 2026-11-18

- Add a grouped chronology and a zoomable horizontal timeline with playback, filters, and direct citation access.
- Add optional event times, ranges, and time-zone labels, plus quick date editing and a Show in Timeline action on Event cards.
- Automatically title cards and sources from dropped, pasted, or manually added YouTube links. Preserve custom titles and offer a retry when lookup fails.

## 1.0.0-alpha.3 — 2026-11-18

- Expose board-wide connection defaults in the board toolbar.
- Add Freeform, Top down, Left to right, Radial, and Circular layouts. Automatic layouts preserve branching relationships, and Freeform restores the earlier arrangement.
- Shift-drag on empty canvas to select cards and collapsed sections. Middle-click to fit the selection and return to the previous view.
- Right-click empty canvas to open the card picker and place the new card at the pointer.

## 1.0.0-alpha.2 — local roadmap candidate

- Add Case Desk startup with New/Open/Sample, saved-workspace resume, real board previews, searchable pinned recents, missing-folder location, explicit draft recovery and an opt-in reopen preference. New and sample investigations start as independent recoverable drafts.
- Support native project-folder, project.json and research-bundle drops while preserving cancellation, project-lock and unsaved-work protections. Compact Case Desk windows restore the full editor bounds when an investigation opens.
- Case Desk targeted local checks: 9 catalog/domain tests and 9 Electron journeys passed. Manual acceptance and the final combined/package gate remain pending.
- Add project tags, filtering, bookmarks, folder navigation and formatted private notes with evidence links.
- Add free connector endpoints, shared junctions, image-detail pins and bounded obstacle routing. Preserve connector geometry in saved stories.
- Add people/organization/location profiles, portraits, supported relationship certainty and reversible cycle-safe hierarchy layouts.
- Add waveform research, markers, persistent caption imports, microphone recording and narration controls.
- Add approved sanitized audio/video, section reveals, richer transitions and standalone offline audience exports.
- Add app-open public RSS/page watches, reviewed evidence inbox, page comparisons, deduplication and bounded requests.
- Migrate schema 1/2 projects to schema 3 with original backups. Add a reproducible demo, local packaged verification and build provenance.
- Keep CI, signing, hosted monitoring, cloud collaboration and AI processing outside this local candidate.


## 1.0.0-alpha.1 — development

- Fix section title/grip dragging; add boundary resizing, fit-to-members, and explicit membership checkboxes. Place empty sections beside occupied content and center newly created sections.

- Fix blank media cards: Image/Audio choices attach files, cards render pictures/players, and excerpt playback respects saved ranges.
- Fix unsaved imports with file-first selection and recoverable local drafts; explicit Save chooses a destination without retrying import.
- Fix Cancel in required-field dialogs; preserve validation for submission.
- Preserve audio through board selection/movement and pause research audio before presentation.

- Separate canonical evidence from independent board placements; add boards, folders, reuse, typed person/event details, and a date-range timeline.
- Migrate original alpha projects/bundles to schema v2 while retaining legacy-v1.json on the first save.
- Preserve story layouts independently of board movement; add explicit refresh, frame controls, highlights, cut/fade reveals, and exploration/reset.
- Present only explicitly approved, content-bound, re-encoded images; remove private evidence from open audience output and reject changed image sources until reapproved.
- Preview local PDF pages, text, images and audio. Create cited excerpts, reopen PDF citations at the correct page, and return through navigation history.
- Create timestamped audio excerpts and private notebook cards. Add pin drag connections, elbow paths, and manual bends.
- Add local migration/privacy/portability acceptance coverage and document the remaining milestones. Manual acceptance is pending; CI remains deferred.


- Replace the Add Evidence type dialog with a grouped card menu, original outline icons, descriptions, and a teal focus state.
- Add arrow-key navigation, Home/End, typeahead, Escape/Tab dismissal, and responsive scrolling.
- Match sidebar, evidence-list, and card-header icons to the new icon family.
- Add local Electron coverage for all eight card choices, focus behavior, light/dark themes, and short windows.

## 1.0.0-alpha — 2026-11-17

First working Windows desktop iteration of True Holmes.

- Research cards, source library, citations, notebook, labeled attached connectors, edge pins, and sections.
- Light/dark workspace, thread/yarn-like connection styles, search, multi-selection, keyboard alternatives, Undo/Redo, and reduced motion.
- Local folder save/open, autosave, previous-save recovery, copied/linked files, relinking, and portable research bundles.
- Chapters, text-based audience views, manual reveals, private presenter notes, and a separate audience window.
- Local domain/storage regression tests and Electron workflow tests. No CI configured.

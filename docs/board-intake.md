# Milestone 18: drag-and-drop, paste and card resizing

Implemented locally on `codex/roadmap-local-implementation`; user accepted on November 17, 2026. Run `npm start` after restarting the application. The existing portable build has not been rebuilt for this work.

## Add evidence on the board

- Drop local images, audio, video, PDFs or TXT documents onto the Evidence board. A highlighted drop target appears. Original files are copied into project assets. Large local videos are copied and hashed in streams and played through a local byte-range protocol; they are not sent through IPC as base64.
- Drag browser links or selected text to the board. Paste links, plain text, selected passages or clipboard images/screenshots after clicking the canvas. Normal paste inside text fields is preserved.
- Dropped cards start at the pointer in board coordinates. Pasted cards start near the visible canvas center. Batches use a three-column grid, select the new cards and create one Undo step.
- Matching local file contents reuse the existing imported source; matching normalized HTTP(S) URLs reuse their source. Each input can still create its own evidence card. Successful imports remain when another file fails; the result names failures.
- Selected passages retain supplied source URLs from URI data, HTML citations/anchors or SourceURL metadata. Text without source metadata becomes a note. HTML is parsed as inert text and never inserted into the app.
- Dragging a web URL onto the board places the card immediately and fetches the page title and a share image in the background. The thumbnail is saved with the shared source and works offline after saving. A missing image leaves a text card. The card menu offers **Open original**, **Fetch link preview** or **Refresh preview**, and an image visibility toggle when available.
- **Project menu → Automatic previews for dropped links** controls automatic fetching. Pasted web links can be fetched manually from the card or Sources. Existing YouTube cards keep their video title and playback behavior. Preview requests use the public-fetch adapter, and preview images are scoped to the research board.

Limits: 64 inputs per file batch or URL paste; 50 MB per clipboard/non-video file; 100 MB combined for small files; dropped local videos up to 2 GB each and 4 GB total per batch; 20,000 pasted text characters. Supported local formats match existing source imports: PNG/JPEG/WebP/GIF, MP3/WAV/OGG/M4A, MP4/WebM/MOV, PDF and TXT. Folders and unsupported files receive error messages. Files retain the existing local source-grant and project-lock behavior.

Dropping onto an existing card to attach a citation remains the roadmap's follow-up scope; current drops create new cards. YouTube sources already reuse inline playback and the larger media viewer.

## Resize cards

Board titles wrap up to three lines by default. A narrow link card places its image below the title. For a longer title, use **Card actions → Fit to title** to show the full title and grow the card vertically if needed. This can be undone.

Every card has a visible bottom-right resize grip. Drag it to resize; movement accounts for board zoom and creates one Undo step. Focus the grip and use arrow keys for 10-unit adjustments, or Shift+arrows for 20. The inspector exposes precise Width and Height fields. Width is bounded to 160–1200 and height to 120–1200 board units. Dimensions affect the placement, leaving canonical evidence content and other placements unchanged. Saved story layouts retain their existing independent geometry.

## Verification

User confirmed that this milestone passes on November 17, 2026, after retesting the fixes for immediate media loading, large local video drops, responsive YouTube players, automatic thumbnails and board-to-viewer selection. This records local acceptance; changes remain uncommitted and the portable build has not been rebuilt.

`npm run check` completed successfully (log: `test-results/milestone18-full-check.log`). The intake and viewer suites passed again after the final offline-preview adjustment. `git diff --check` also passed. No packaged verification is claimed.

Manual-test fixes: imported sources are persisted before board hydration, failed cached reads can retry, and the regression now checks actual decoded images and video metadata immediately after drop/paste. A 55 MB padded WebM fixture verifies large-file copy, streamed playback and seeking. Range/HEAD/error behavior is covered separately. YouTube placeholder actions have explicit contrast on white cards in dark mode; YouTube thumbnails load automatically when cards are displayed. Large videos remain subject to existing bundle export and audience preparation limits.

`npm run test:intake` covers parsing, source reuse, original bytes, partial failure and approval defaults, plus Electron journeys for offline link paste, grid placement and batch Undo/Redo, cited text, native-backed file drops, clipboard image bytes, pointer/keyboard/numeric resizing, canvas paste focus, explicit metadata requests and save/restart. The suite is part of `npm run check` and future packaged verification. Browser-specific clipboard formats, physical drag gestures from other applications and general usability remain available for user testing.

# Canonical evidence and finding-context navigation

Project-scoped evidence results are canonical items, including items with no board appearances. Rows without a placement say No board appearance and provide Place on board. Board rendering, asset hydration and saving a new board view still use only actual placements on the active board; project-wide list scope cannot manufacture cards or render another board's content.

Tag-manager associated evidence, notebook links, profile supporting-evidence links and finding claim links share the same navigation helper. Existing appearances open directly, preferring the requested/current board. An unplaced canonical item opens an explicit board picker. Cancel changes no project data. Confirm reuses the same evidence identity, text, sources and tags and adds only a placement; Undo removes that placement. Navigation clears view filters that would hide the chosen evidence.

Every finding displays each watch association's board or Entire project scope and linked claim, with direct buttons. Deleted watch associations remain visible with an explicit unavailable-context label. Claim links also support unplaced evidence through the shared placement picker. Notifications focus the correct inbox finding, preserve its current review state and expose the same actionable context.

Verification:

- `node --test tests/evidence-navigation.test.mjs`: two model checks for canonical result identity, board-only rows, multiple appearances and multi-watch/deleted-watch context.
- `node tests/navigation-hardening-app.test.mjs`: five Electron workflows covering manager cancellation/placement/Undo without duplication, project-scope orphan visibility, notebook links, board/claim context navigation and production-IPC finding notifications using injected HTTPS fixture responses.
- Existing tag, editor and research-watch suites remain regression gates. No schema or network security boundary changes are required.

# Local roadmap implementation

Integration branch: `codex/roadmap-local-implementation`.
Baseline: `063f52d` (user verified section and media fixes).

Current candidate: `1.0.0-alpha.2`, source/build commit `9af9df285ac8585c5fed2d696cd489d7051df13e`. Accepted scope is milestones 1–15, with milestone 11 planning only. Subsequent roadmap additions are outside this candidate.

The complete local gate passed **223 checks** (112 model/storage and 111 Electron journeys), plus the bounded routing benchmark. All **15 packaged suites / 111 Electron journeys** passed against the rebuilt Windows executable. The later test-only narration follow-up waits for completed approval and verifies its exact content hash; its seven journeys passed in development and packaged modes. User manual acceptance remains pending.

## Completion policy

Tasks move through queued, implementing, review, integrated, locally verified, ready for user testing, and user accepted. A worker commit is not acceptance. Integration requires inspection, targeted checks, full wave regression, and packaged verification. Manual user acceptance stays separate.

No CI or public deployment. Windows is the executable verification target. Signing, additional operating systems and hosted monitoring need external configuration. Milestone 11 produces an architecture/privacy plan, consistent with its planning-only issue. Milestone 14 implements app-open RSS/public-page monitoring; later news APIs, AI and closed-app services remain separate future scope.

## Acceptance ledger

| Milestone | Remaining local deliverables | State |
|---|---|---|
| 1 Reliability | Cross-feature recovery, migration, cancellation, malformed data and larger-project checks | Locally verified: schema3 migration/backups, atomic replacement failure and 400-card capacity checks |
| 2 Evidence identity | Verify reuse/removal/privacy with every new feature | Locally verified: canonical identities, independent placements, removal/deletion and cross-feature navigation |
| 3 Presentation | Richer transitions, approved media playback/narration, audience export | Locally verified: actual transcoding, separate audience, offline export, cancellation/privacy revocation and shutdown |
| 4 Sources | Backlinks and supported-format/error acceptance | Locally verified; OCR remains a later follow-up in issue 4 |
| 5 Connectors | Free endpoints, junctions, detail pins, endpoint editing, obstacle routing | Integrated; 9 domain + 6 editor journeys; bounded dense routing benchmark |
| 6 Audio | Waveforms, markers, persistent transcripts/import, recording, narration | Locally verified; 7 domain + 7 editor journeys, 7 source regressions and audience delivery checks |
| 7 Organization | Bookmarks, richer filters, folder navigation and reduced-motion animations | Integrated and locally verified: bookmarks, filters, folder navigation/edit/remove, reduced-motion handling |
| 8 Notes | Formatting, checklists, internal links and private note-to-card workflows | Locally verified: restricted Markdown, checklists, canonical links and explicit placement of unplaced evidence |
| 9 Desktop | Windows package, recovery/performance, installer/update policy and configuration boundaries | Windows portable package verified; signing/platform prerequisites documented |
| 10 Workflow | Local gates, schema policy, acceptance records and reproducible handoff; CI deferred | Local gates, schema/delivery policy, build provenance, demo and manual guide delivered; ready for user testing |
| 11 Connected research | Optional sync/collaboration/capture/AI architecture and privacy planning | Planning document delivered; no connected implementation claimed |
| 12 People | Portraits, relationships/status/citations, hierarchy/freeform layouts, cycles, search/legend | Locally verified; 9 domain + 5 editor journeys; default audience relationship certainty is explicit |
| 13 Tags | Stable identity/migration, chips, manager, bulk edits, filters, persistence/accessibility | Integrated; 7 domain + 8 editor journeys; independent review fixes verified |
| 14 Research | Bounded public fetch adapters, app-open watches, inbox/dedupe/diffs/approval/alerts | Locally verified; 14 domain + 8 editor journeys, plus notification/context navigation |
| 15 Case Desk | Resume, recent projects, New/Open, sample case, recovery entry points and launch preference | Integrated and independently reviewed; 9 catalog/domain + 9 Electron journeys; [scope and POC](case-desk-start-screen.md) |

## Subsequent local milestones

Milestone 27: shared workspace themes, accents, canvas preferences and Gilded Noir implemented locally; full development gate and targeted appearance checks passed. User accepted November 17, 2026; packaged verification pending. [Guide and POC](workspace-appearance.md).

Milestone 26: Case Desk clarity, draft management and guided file workflows implemented locally; the full development gate passed. User accepted November 17, 2026; packaged verification remains separate. [Scope and manual guide](case-desk-clarity.md).

Milestone 25: card typography, optional information and connection text implemented locally; full development gate passed. User acceptance and packaged verification pending. [Scope and POC](card-typography.md).

User confirmed milestones 20–23 work on November 17, 2026. Their local acceptance is recorded; no new packaged verification is implied.

Milestone 24: media fit/crop/fit-card implemented locally; full development gate and focused follow-up checks passed. User accepted November 17, 2026; packaged verification remains separate. [Scope](media-fit.md).

Milestone 20: searchable individual notes, docked contextual editing, private voice recordings and excerpt backlinks implemented locally; full development regression passed. [Guide](notebook-and-voice-notes.md).

Milestones 20–23 are ready for local user testing on this branch using `npm start`. The existing portable executable has not been rebuilt for these changes. [Focused manual guide](manual-test-20-23.md). This is separate from the historical packaged 1–15 candidate above.

Milestone 23: connection editing, defaults and Pins & Yarn implemented locally; full development regression passed; user acceptance and packaged verification pending. Includes valid attachments, accurate drop highlights, reconnection, Auto/Manual routing, style/color pills, per-property inheritance/overrides and optional physical pins. [Scope, acceptance criteria and POCs](connection-editing.md).

Milestone 22: Source Library redesign implemented locally; full development regression passed; user acceptance and packaged verification pending. [Scope, acceptance criteria and POC](source-library.md).

Milestone 21: Evidence Dossier inspector implemented locally; full development regression passed; user acceptance and packaged verification pending. [Scope, acceptance criteria and POC](evidence-dossier.md).

Milestone 18: drag-and-drop/paste evidence and improved card resizing user accepted on November 17, 2026, following the media-loading, large-video, responsive YouTube and viewer-selection fixes. Includes original-file copies, clipboard images, offline links, cited selected text, batch grid/selection/Undo, source reuse, per-file errors, on-demand link metadata and pointer/keyboard/numeric resizing. See [the intake and resizing guide](board-intake.md). No portable build verification is claimed for this later work.

Milestone 17 / issue #19: side-panel and full-screen media viewer implemented locally; user testing pending. Includes image zoom/fit, local video playback retained across modes, lazy local thumbnails and YouTube embedding on viewer open with external fallback. See [the viewer guide](media-viewer.md). This work is outside the previously packaged milestones 1–15 candidate.

## Agent handoff contract

Each handoff names its commit, files, data/API contracts, acceptance results, test commands, unresolved risks and next step. Workers use isolated worktrees. Coordinator integrates sequentially and owns the unified schema migration. No worker pushes, merges or marks a milestone complete independently.

## Final handoff requirements

Pushed branch and PR; rebuilt portable Windows application; exact verified commit; fresh demo investigation; automated report; feature-by-feature manual checklist; upgrade/recovery instructions; explicit external prerequisites and limitations. No placeholder action counts as implemented.

## Verified checkpoints

- Coordinator notebook/bookmark checkpoint: `npm run check` passes 68 checks (32 domain/storage, 15 editor, 5 menu, 9 foundation, 7 media). Packaged verification follows integration.

- Full integrated checkpoint `8b295bf`: 132 local checks passed. Subsequent targeted verification covers atomic-replacement failure, folder-management navigation, dense editor capacity (400 cards / 200 connections; load ~444 ms, redraw/filter ~350 ms), research hardening and POI integration. This is not final packaged acceptance.
- Review fixes include stale tag filters, selected notebook link labels, frozen connector story geometry, asynchronous narration actions, stale watch results, restored evidence appearances, long-page comparisons, and shared network request/deadline budgets.

- Original 14-milestone combined local gate: 202 checks passed (101 domain/storage/model checks and 101 Electron journeys), plus the bounded routing benchmark. This precedes the final graceful-shutdown follow-up and new Case Desk startup integration; final packaged verification remains pending.

- Final accepted 1–15 candidate: local gate 223 checks; all 15 packaged suites / 111 Electron journeys passed. Build source `9af9df2`; verification harness `1d5e993`. Exact archive hash and reproduction commands are recorded in [the final local test report](local-test-report.md). Earlier pending-status checkpoints above are historical.

Milestone 28: connection toolbar, named/recent/custom color controls, draft Apply/Cancel defaults, collapsible settings and clearly layered physical pins implemented locally; full development gate passed November 17, 2026. User accepted manual testing November 17, 2026; packaged verification pending. [Scope and manual tests](connection-workbench.md).

Milestone 29: direct card/connection editing, context menus, safe media replacement, shorter inspector, placement-local stacking and focus/minimap navigation implemented locally; full development gate passed November 17, 2026. User accepted the milestone and context-menu flyout fix November 17, 2026; packaged verification pending. [Scope and manual tests](direct-board-actions.md).

Milestones 30–31: Timeline event creation (including source-citation entry), canonical Evidence inspector and project-wide Relationships workspaces implemented locally. Shared claims, evidence roles/citations, two-board displays, explicit connector promotion, network exploration and explicit reporting hierarchy are included. Six focused model checks and the Electron journeys pass. Full `npm run check` passed November 17, 2026 (`test-results/milestone30-31-full-check.log`, `FULL_CHECK_EXIT=0`). User acceptance and packaged verification pending. [Scope and manual tests](timeline-and-relationship-workspaces.md).

Built-in sample expanded November 17, 2026: Case Desk opens the complete locally generated feature demo with shared/competing claims, Timeline events, actual local media, private notes and a pinned tour. Full development gate passed (`test-results/sample-expansion-full-check.log`, `FULL_CHECK_EXIT=0`). Existing samples are preserved; create a fresh sample to explore the update. Packaged verification remains pending. [Sample guide](expanded-sample.md).

Image-to-entity cards implemented and locally verified November 17, 2026: in-place conversion, existing-entity portraits, photo/compact previews, profile metadata, fit/crop and shared/board-only drag relationships. Full development gate and focused model/Electron checks passed. User acceptance and packaged verification pending. [Scope and manual tests](image-entity-cards.md).

Existing-image portrait selection implemented and locally verified November 17, 2026. Person-card and Evidence inspectors offer searchable existing-image thumbnails plus Import new image; source/citation reuse, layout, cross-board identity and replacement review are preserved. Full development gate passed (`test-results/existing-portrait-full-check.log`, `FULL_CHECK_EXIT=0`). User acceptance and packaged verification pending.

Milestone 32: voice-note discovery, Notebook timestamps/filters, canonical linked recording counts and per-card pins, confirmed evidence/note deletion, archive/restore, unused-evidence review and separate copied-media cleanup implemented on `codex/notes-voice-and-evidence-lifecycle`. Prior work checkpoint `6051ecf`; implementation source `ed7138c`. Full `npm run check` passed November 17, 2026 (`test-results/notes-lifecycle-check.log`, exit 0), including explicit playback, restart, Undo, reference cleanup, stale review/save failure and linked-original-inside-assets protection. Portable Windows build is tied to that source; all 31 packaged suites passed (`test-results/notes-lifecycle-packaged-check.log`, `test-results/packaged-verification.json`, exit 0). User acceptance remains pending. [Scope and manual tests](notes-voice-and-evidence-lifecycle.md).

Milestone 33: audio source import/reuse, private-note/evidence modes, optional canonical audio pins, person-focused evidence/search/type/state filters and explicit multi-entity associations implemented on `codex/audio-and-person-evidence`. Runtime source `79b02b4`. Full local gate passed (`test-results/person-evidence-full-check.log`, exit 0); final association normalization also passed focused model/Electron and demo checks. All **32 packaged suites** passed on the rebuilt Windows application (`test-results/person-evidence-packaged-check.log`, `test-results/packaged-verification.json`, exit 0). Imported bytes, private ownership, excerpt playback, source reuse, image association, cancellation, shared entities, deletion/Undo/Redo, copied pins and restart are covered. User acceptance remains pending. [Scope and manual tests](audio-and-person-evidence.md).

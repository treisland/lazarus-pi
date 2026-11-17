# Local roadmap implementation

Integration branch: `codex/roadmap-local-implementation`.
Baseline: `063f52d` (user verified section and media fixes).

## Completion policy

Tasks move through queued, implementing, review, integrated, locally verified, ready for user testing, and user accepted. A worker commit is not acceptance. Integration requires inspection, targeted checks, full wave regression, and packaged verification. Manual user acceptance stays separate.

No CI or public deployment. Windows is the executable verification target. Signing, additional operating systems and hosted monitoring need external configuration. Milestone 11 produces an architecture/privacy plan, consistent with its planning-only issue. Milestone 14 implements app-open RSS/public-page monitoring; later news APIs, AI and closed-app services remain separate future scope.

## Acceptance ledger

| Milestone | Remaining local deliverables | State |
|---|---|---|
| 1 Reliability | Cross-feature recovery, migration, cancellation, malformed data and larger-project checks | Integrated: schema3 migration/backups, atomic replacement fault and capacity checks; final packaged gate pending |
| 2 Evidence identity | Verify reuse/removal/privacy with every new feature | Integrated and locally verified; final cross-feature candidate pending |
| 3 Presentation | Richer transitions, approved media playback/narration, audience export | Implementing: presentation worker; actual transcoding/export journeys running |
| 4 Sources | Backlinks and supported-format/error acceptance | Locally verified; OCR remains a later follow-up in issue 4 |
| 5 Connectors | Free endpoints, junctions, detail pins, endpoint editing, obstacle routing | Integrated; 9 domain + 6 editor journeys; bounded dense routing benchmark |
| 6 Audio | Waveforms, markers, persistent transcripts/import, recording, narration | Integrated; 6 domain + 7 editor journeys; audience delivery in presentation wave |
| 7 Organization | Bookmarks, richer filters, folder navigation and reduced-motion animations | Integrated and locally verified: bookmarks, filters, folder navigation/edit/remove, reduced-motion handling |
| 8 Notes | Formatting, checklists, internal links and private note-to-card workflows | Locally verified; 2 domain checks + editor journey; packaged verification pending |
| 9 Desktop | Windows package, recovery/performance, installer/update policy and configuration boundaries | Portable build gate and policies implemented; final package pending; signing/platform prerequisites documented |
| 10 Workflow | Local gates, schema policy, acceptance records and reproducible handoff; CI deferred | Implementing |
| 11 Connected research | Optional sync/collaboration/capture/AI architecture and privacy planning | Planning document delivered; no connected implementation claimed |
| 12 People | Portraits, relationships/status/citations, hierarchy/freeform layouts, cycles, search/legend | Integrated; 8 domain + 5 editor journeys |
| 13 Tags | Stable identity/migration, chips, manager, bulk edits, filters, persistence/accessibility | Integrated; 7 domain + 8 editor journeys; independent review fixes verified |
| 14 Research | Bounded public fetch adapters, app-open watches, inbox/dedupe/diffs/approval/alerts | Integrated; 14 domain + 7 editor journeys; final candidate pending |
| 15 Case Desk | Resume, recent projects, New/Open, sample case, recovery entry points and launch preference | Implementing; user added to this build; [scope and POC](case-desk-start-screen.md); independent backend review in progress |

## Agent handoff contract

Each handoff names its commit, files, data/API contracts, acceptance results, test commands, unresolved risks and next step. Workers use isolated worktrees. Coordinator integrates sequentially and owns the unified schema migration. No worker pushes, merges or marks a milestone complete independently.

## Final handoff requirements

Pushed branch and PR; rebuilt portable Windows application; exact verified commit; fresh demo investigation; automated report; feature-by-feature manual checklist; upgrade/recovery instructions; explicit external prerequisites and limitations. No placeholder action counts as implemented.

## Verified checkpoints

- Coordinator notebook/bookmark checkpoint: `npm run check` passes 68 checks (32 domain/storage, 15 editor, 5 menu, 9 foundation, 7 media). Packaged verification follows integration.

- Full integrated checkpoint `8b295bf`: 132 local checks passed. Subsequent targeted verification covers atomic-replacement failure, folder-management navigation, dense editor capacity (400 cards / 200 connections; load ~444 ms, redraw/filter ~350 ms), research hardening and POI integration. This is not final packaged acceptance.
- Review fixes include stale tag filters, selected notebook link labels, frozen connector story geometry, asynchronous narration actions, stale watch results, restored evidence appearances, long-page comparisons, and shared network request/deadline budgets.

- Original 14-milestone combined local gate: 202 checks passed (101 domain/storage/model checks and 101 Electron journeys), plus the bounded routing benchmark. This precedes the final graceful-shutdown follow-up and new Case Desk startup integration; final packaged verification remains pending.

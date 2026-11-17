# Local roadmap implementation

Integration branch: `codex/roadmap-local-implementation`.
Baseline: `063f52d` (user verified section and media fixes).

## Completion policy

Tasks move through queued, implementing, review, integrated, locally verified, ready for user testing, and user accepted. A worker commit is not acceptance. Integration requires inspection, targeted checks, full wave regression, and packaged verification. Manual user acceptance stays separate.

No CI or public deployment. Windows is the executable verification target. Signing, additional operating systems and hosted monitoring need external configuration. Milestone 11 produces an architecture/privacy plan, consistent with its planning-only issue. Milestone 14 implements app-open RSS/public-page monitoring; later news APIs, AI and closed-app services remain separate future scope.

## Acceptance ledger

| Milestone | Remaining local deliverables | State |
|---|---|---|
| 1 Reliability | Cross-feature recovery, migration, cancellation, malformed data and larger-project checks | Queued |
| 2 Evidence identity | Verify reuse/removal/privacy with every new feature | Queued |
| 3 Presentation | Richer transitions, approved media playback/narration, audience export | Queued |
| 4 Sources | Backlinks, format/error acceptance, finite OCR feasibility/scope decision | Queued |
| 5 Connectors | Free endpoints, junctions, detail pins, endpoint editing, obstacle routing | Implementing: connector worker |
| 6 Audio | Waveforms, markers, persistent transcripts/import, recording, narration | Queued |
| 7 Organization | Bookmarks, richer filters, folder navigation and reduced-motion animations | Bookmarks locally verified; filters implementing in tags worker; folder navigation pending |
| 8 Notes | Formatting, checklists, internal links and private note-to-card workflows | Locally verified; 2 domain checks + editor journey; packaged verification pending |
| 9 Desktop | Windows package, recovery/performance, installer/update policy and configuration boundaries | Queued |
| 10 Workflow | Local gates, schema policy, acceptance records and reproducible handoff; CI deferred | Implementing |
| 11 Connected research | Optional sync/collaboration/capture/AI architecture and privacy planning | Planning document delivered; no connected implementation claimed |
| 12 People | Portraits, relationships/status/citations, hierarchy/freeform layouts, cycles, search/legend | Queued after connectors |
| 13 Tags | Stable identity/migration, chips, manager, bulk edits, filters, persistence/accessibility | Implementing: tags worker |
| 14 Research | Bounded public fetch adapters, app-open watches, inbox/dedupe/diffs/approval/alerts | Implementing: watches worker |

## Agent handoff contract

Each handoff names its commit, files, data/API contracts, acceptance results, test commands, unresolved risks and next step. Workers use isolated worktrees. Coordinator integrates sequentially and owns the unified schema migration. No worker pushes, merges or marks a milestone complete independently.

## Final handoff requirements

Pushed branch and PR; rebuilt portable Windows application; exact verified commit; fresh demo investigation; automated report; feature-by-feature manual checklist; upgrade/recovery instructions; explicit external prerequisites and limitations. No placeholder action counts as implemented.

## Verified checkpoints

- Coordinator notebook/bookmark checkpoint: `npm run check` passes 68 checks (32 domain/storage, 15 editor, 5 menu, 9 foundation, 7 media). Packaged verification follows integration.

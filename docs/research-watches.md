# Research watches and evidence inbox

Open **Analysis → Research alerts** in the case sidebar for board-linked watches. Milestone 14 supports RSS/Atom and selected public HTML/text pages, with project/board scope, optional claim context, local include/exclude keywords, pause/resume, manual checks and interval scheduling. Watches run only while the case is open. Reopening performs one due check per watch rather than replaying missed intervals. For provider search, research jobs, and the capture review queue, open **Research**. [Research workspace](research-workspace.md)

The inbox shows original URL, publisher, available publication date, retrieval time, watch context and supporting excerpt. Changed pages retain old/new normalized text. Review & approve allows editing the evidence title/excerpt and selecting a board; it creates a cited card without rewriting an existing claim. Dismiss hides a finding; Mute URL prevents later versions from generating findings. Returning a muted finding to New unmutes it. The digest counts findings since the previous review and remains available next session. Notifications link to the new finding. The inbox supports review-state, board/project and text relevance filters.

## Persistence contract

`project.research` is a versioned extension initialized by the schema 3 migration:

```
{version:1,watches:[],findings:[],runs:[],digestSeenAt:null}
```

`researchState(project)` explicitly initializes legacy projects. `validateResearch(project)` accepts absent legacy data and validates any present extension; schema 3 requires initialized defaults. Existing save/recovery/bundle operations preserve the extension. Findings retain watch associations even after deleting a watch; deleting canonical evidence clears claim/finding references, with Undo restoring them. Audience projection never includes watch settings, snapshots, history or unreviewed findings.

## Network and provider decision

The main process performs bounded HTTP(S) requests; renderers cannot fetch arbitrary remote content. Only standard public ports are supported. Embedded URL credentials and common credential query parameters are rejected; public adapters have no authentication configuration. DNS results must all be public and the chosen address is pinned into the request. Redirect destinations are revalidated; private, loopback, link-local and reserved network destinations are blocked. Responses are limited to 2 MB, redirects to three, and network requests have inactivity/total timers. Hosts are throttled; repeated source failures back off. Configurable request count, run-time budget and check interval bound automatic activity. A cumulative request budget and deadline span DNS, redirects and response completion; the deadline cancels active requests and no new request begins after it expires. URL rotation prevents small request budgets from starving later sources.

RSS/Atom adapters parse bounded source text without executing scripts or resolving XML entities. Page extraction removes scripts/styles/navigation and normalizes whitespace so cosmetic markup changes do not alert. This is a visible-text comparison, not semantic interpretation. Pages requiring JavaScript, login, paywall access or anti-bot bypass are unsupported and return actionable errors. Source failure is distinct from a successful check with no matches; partial failures are recorded without discarding successful findings.

Firecrawl was evaluated as an alternative extraction boundary: richer JS-page extraction would add an external provider, API credentials, cost and transfer of watched URLs. The MVP uses direct public-source adapters and requires no credentials or paid service. No secrets are stored in projects/bundles. Future authenticated providers must keep credentials in OS/app-profile secure storage. Closed-app monitoring, news APIs, AI ranking/summaries and hosted notifications are not implemented by this MVP.

## Verification

- `npm run test:watches`: 14 domain/network/persistence checks and eight Electron journeys. Navigation tests additionally cover notification and board/claim context deep links.
- Fixture tests cover feed dedupe, shared watch associations, meaningful page changes, cosmetic changes, mute, approval/citations, Undo/Redo, schedules/backoff, network boundaries, audience exclusion, deletion references and bundle round trips.
- Electron journeys exercise the production IPC and parser with test-only injected HTTPS responses. They cover watch creation/editing, feed repeats, reviewed approval, undo/redo, page comparisons, pause/resume, rate-limit errors and save/reopen.
- Earlier portable-package journeys and a production HTTPS request to example.com succeeded without injected transport. The final candidate's complete packaged result is recorded in [the local test report](local-test-report.md).
- Existing 62 local checks passed before final small additions; coordinator reruns the complete integrated suite after merging parallel feature work.

Manual local testing: add a public feed URL, set keyword filters, Check now, review/approve a finding, follow its citation, save/reopen and export/import. Add a stable public page watch, inspect its first snapshot and any later old/new comparison. Test a blocked or unavailable URL and confirm earlier findings remain. Keyboard Tab/Enter reaches all actions; both themes inherit application colors. Maintainer manual acceptance remains separate from automated verification.

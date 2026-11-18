# Milestone 26: Case Desk clarity and file workflows

Status: implemented locally, automatically verified and user accepted November 17, 2026. Packaged verification remains separate.

## Behavior

Case Desk leads with Continue investigating, followed by searchable pinned/recent investigations with grid/list views. Local drafts no longer appear as an expanding recovery warning above the main content. The launch screen shows at most three draft rows and a count; Manage drafts provides search, name/date sorting, a recovery filter and pages of 20 rows. Available board previews, exact modification times and expandable storage locations identify drafts.

Ordinary local drafts are work saved inside True Holmes. Recovery available means the normal project could not be read and a validated recovery copy is available; opening it still requires the existing recovery confirmation. Recovery never silently replaces saved work.

Continue reopens a draft. Save to folder opens it and guides the permanent save. Multi-select discard explicitly confirms moving drafts and copied files to the system Recycle Bin. The active investigation and drafts locked by another process are protected. Failed recycling restores the draft folder where possible. Removing a recent entry continues to leave project files intact. There is no automatic deletion of meaningful drafts.

## Saving

The first permanent save shows an editable folder name, a parent-location picker and the exact destination. **Create folder & save** creates a new investigation folder containing project.json, notes/boards and copied assets. Linked originals remain linked. Existing folders are never overwritten. Cancel creates no investigation. Subsequent saves update the chosen folder without prompting again.

The editor retains its saved-state indicator and provides Choose permanent location for drafts, or Show folder for saved investigations. Saving successfully reports the destination. Saved draft snapshots are archived from the launch list without deleting their original files.

## Opening, importing and sharing

- **Open investigation…** explains three choices before the native picker: open an investigation folder, select its project.json, or import a .thbundle. Ordinary images, PDFs and video belong under Add evidence.
- **Import bundle…** previews the investigation name, board/source counts and the inclusion of private research. The user chooses a parent folder and confirms a readable destination such as `Harbor case (imported)`. A collision gets a new numbered folder; the source bundle and existing investigation are unchanged.
- **Backup & share…** distinguishes an editable research bundle (.thbundle, including private research and original sources) from an audience story (.html, approved audience content with private research excluded). If no story view exists, the audience option explains the prerequisite and leads to Story.
- Folder drops explain that they open the existing investigation in place. Bundle drops use the same separate-copy import review. The existing drop area identifies the supported folder/project.json/.thbundle inputs.

## Manual testing

1. Create several local drafts and return to Case Desk. Confirm only three rows appear on launch, with the correct total. Open Manage drafts; search, sort, filter recovery, switch pages, and select a batch. Cancel discard and verify nothing changes. Discard disposable drafts and verify Recycle Bin behavior. The active draft must be protected.
2. Continue a draft, then Choose permanent location. Inspect the name/location/destination preview. Cancel, then save into a new folder. Inspect project.json and copied assets using Show folder. Save again; no new picker should appear. Try a duplicate or invalid folder name; existing files must remain unchanged.
3. Open an investigation by folder and project.json. Cancel each chooser. Try another JSON file and verify the explanation. Add source files through Add evidence.
4. Export a research bundle using Backup & share. Import it through the Case Desk action and by dropping the bundle. Review the private-content explanation and destination. Cancel at both review stages. Import twice and verify readable distinct destination folders and an unchanged source investigation.
5. Choose Audience story without saved views, then create a story and export it. Verify approved media and private-research exclusion using the existing audience workflow.
6. Check both grid/list recent views, pin/unpin, return/resume, the smallest supported Case Desk window, keyboard focus and reduced motion.

## Verification commands

`npm run test:case-desk-clarity` covers safe folder creation, more than 50 drafts, metadata caching, active/locked draft protection, rollback after a recycling failure, real guided save/open/import/export flows and cancellation. `npm run test:case-desk` retains catalog, lock, recovery, workspace, native drop and timeout checks. `npm run check` runs the combined development gate.

Launch with `npm start` on `codex/roadmap-local-implementation`. The existing portable executable has not been rebuilt for this milestone.

The full development gate passed: `test-results/milestone26-full-check.log` ends with `FULL_CHECK_EXIT=0`. Four domain checks and four new Electron workflow groups supplement the nine existing Case Desk domain checks and nine existing Case Desk journeys. Screenshots: `test-results/case-desk-clarity.png`, `case-desk-draft-manager.png`, and `case-desk-save-dialog.png`. Native Recycle Bin appearance and subjective UI acceptance remain manual checks.

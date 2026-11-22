# No-install web companion

Open Lazarus PI from an HTTPS link and start an investigation without an installer or account. The hosted entry point serves the application. Investigations and imported files stay in the browser profile until the user explicitly exports them.

## First release

- Open Case Desk, explore a writable sample, create an investigation, or import a desktop project bundle.
- Place and connect evidence cards, edit claims and citations, and write Notebook notes. Save and reopen cases in the same browser profile.
- Download a portable project bundle, transfer it to desktop Lazarus PI, and bring the edited case back to the browser. Explain that bundles can include private evidence, and that clearing site data, private browsing, or switching profiles or devices can make local cases unavailable. Prompt users to download a backup.
- Reuse schema validation, migrations, and board logic through a browser storage and file adapter. Preserve data for desktop-only features when editing or transferring a case. Desktop bundle export embeds accessible machine-linked files and reports missing or inaccessible originals.

Watson, automated source capture and watches, native media preparation, hosted sync, and multi-user editing are follow-up scope.

## Acceptance gates

1. Run browser journeys against the served build with a clean profile in each supported browser. Open the URL, explore the sample, create a case, edit evidence and relationships, add a citation and a note, then reload and reopen the case. Record browser versions, platforms, supported viewport sizes, and the release commit. Cover keyboard and pointer use.
2. Use transactional browser storage. Exercise interrupted writes, quota or storage failures, and simultaneous edits in two tabs. Verify recovery to a valid saved state, an actionable error when saving fails, and protection against stale writes. Restore a downloaded backup into a clean profile.
3. Exercise packaged desktop → web edit → packaged desktop and web → packaged desktop edit → web using `lazarus-pi-bundle` v1. Verify stable IDs, note content, claims, citations, board and story layouts, desktop-only metadata, and embedded asset bytes. Document supported bundle limits. Test portable export of available machine-linked files, errors for missing originals, and rejection of invalid input, unsafe or duplicate asset paths, bad hashes, and oversized bundles. A failed import must leave existing cases intact.
4. Inspect browser requests while importing, editing, saving, and exporting a case. Confirm case text, source URLs, and assets stay local. Verify imported content stays inert and external links require user action. Confirm the web app runs without Electron APIs and the packaged desktop project workflows still pass.
5. Select the HTTPS host and record maintainer approval before publishing the web candidate. Verify the published URL reproduces the approved build and supports the account-free workflow.

## Sign-off process

Two independent agents review the milestone scope before it is filed. Before the milestone closes, an architecture reviewer signs off on adapters, persistence, privacy, and bundle interoperability, and a product and QA reviewer signs off on the no-install journey, recovery, supported browsers, and accessibility checks. Each records a verdict and evidence against the exact candidate commit. Resolve blocking findings and request re-review, then record maintainer acceptance of the hosted candidate.

Both agents approved the scope on November 22, 2026. The architecture review approved the storage, privacy, and packaged bundle gates. The product and QA review approved the no-install journey, recovery, browser coverage, keyboard access, and hosting gates.

Independent architecture and product/QA reviewers approved source candidate `67b01532e5426588b7dbfb95a126f3a47aaafcb3` for maintainer testing. Architecture verified transactional saves, stale-write handling, bundle integrity and limits, and audio preview fallback. Product/QA verified the served Chromium workflow, import dialog focus and cancellation, and backup restore. [Deployment and verification](web-deployment.md)

The maintainer confirmed the hosted editor, bundle import, and overlapping card pin rendering on November 22, 2026. Milestone 57 closed. [Browser Watson continues in milestone 58](web-watson.md).

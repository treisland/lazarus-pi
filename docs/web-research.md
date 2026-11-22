# Research for the browser companion

Add the Search, Jobs and Review workflow to browser investigations, independently of Watson.

- Search public sources through a configured Brave Search or Firecrawl service. Review the provider, query and filters before searching. Reopen recent results and save selected sources. When Firecrawl capture is configured, request article text for a result and review it before saving.
- Save searches as monitors, run them manually or opt into checks while the case is open, and pause or resume scheduled checks. Review new and changed results in a case-local queue. Dismiss reviewed findings or save them to Sources for use as evidence.
- Preserve browser Research history and desktop research records in project bundles. Keep provider credentials on the same-origin service and require a separate access token for Research. Keep Research usable for local review when the service is unavailable.

## Acceptance and sign-off

Verify search, capture preview and save, manual and scheduled monitor behavior, changed-result review, browser recovery and bundle transfer. Verify that credentials and unrelated case data stay out of browser requests, and that Watson remains independent. Architecture and product/QA reviewers record independent verdicts before the branch is pushed for maintainer review.

Architecture and product/QA independently approved source candidate `dab9d79e935bc53b538d0af149a599d5814931cd` on November 22, 2026. All ten Research tests passed, including the served Chromium workflow and desktop bundle-reader compatibility. The hosted service still needs verification with the maintainer's configured provider. [Deployment and acceptance checklist](web-research-deployment.md)

Both reviewers approved combined Watson and Research candidate `69ba78b432b704541c64fd1845f76144e4c16182`. All 17 combined tests passed. The server rejects duplicate access tokens when both services are enabled. Marking a finding reviewed moves it out of Pending and retains it in Reviewed history.

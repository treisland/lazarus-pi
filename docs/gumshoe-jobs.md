# Watson Jobs and resource reconciliation

[GitHub milestone 36](https://github.com/treisland/lazarus-pi/milestone/36)

For one-time investigations, board generation, and claim review, see the [Watson guide](gumshoe-milestones.md).

A job is a case-scoped assignment with a task type, goal, source list, output preferences, model, and schedule. Ship on `feature/gumshoe-jobs`.

1. Add the Jobs dashboard, editor, schedule, and recoverable run history. Support Manual, Every X minutes/hours/days, Daily, and Weekdays while the case is open, with Run now and Pause.
2. Ingest RSS/Atom, public pages, direct and optional Firecrawl capture, supplied text, imported text excerpts, and selected case evidence. Keep dated source versions and skip repeats.
3. Review meaningful changes with cited proposals to attach a source, draft evidence, update a timeline, or flag a claim. Keep a reviewed baseline and group active updates.
4. Suggest matches for people and organizations based on names, aliases, and case context. Permit attaching, redirecting, creating a separate record, and previewing field changes.
5. Add opt-in discovery and Save as job from an investigation. Keep capture and review functional with local models. Closed-app scheduling belongs to a later milestone.

Verify three observed revisions to one advisory produce one open review item; verify distinct stories can be attached to one Person card and repeated imports cannot duplicate their citations.

## Try the milestone

Open an investigation and choose **Jobs**. Create a capture-only job to check RSS or URLs without a model, or choose a configured model for draft outputs. Save optional Firecrawl and Brave Search keys in Watson settings. Brave discovery uses an explicit query and approved domain. The desktop scheduler checks jobs while the case is open and uses local system time. Missed intervals coalesce into one due run. Run errors use bounded retries and appear in the job’s history.

The source inbox retains captured versions and per-resource outcomes. Use **Attach source** to append a citation to an existing evidence card, **Choose another card** to redirect an identity match, or review a proposed timeline or card change before applying it. Captures made from pasted text or private evidence remain private in audience output.

Run `npm run test:gumshoe-jobs` for offline fixture coverage of RSS, Firecrawl, Brave discovery, model proposals, scheduling, source versions, and the desktop review journey.

**Web crawl** jobs can run without a seed URL. Supply a search query, an approved domain, and a result limit. Choose Brave Search, Firecrawl Search, or a compatible OpenAI model. Watson runs the search each time, captures the approved pages, and compares them with previous runs. Direct capture rejects redirects outside the approved search domain. Search providers receive the configured search query and domain, while the job’s analysis model receives the captured material. Capture-only output skips the analysis call.

## Live search and monitoring

[GitHub milestone 43](https://github.com/treisland/lazarus-pi/milestone/43)

Open **Jobs → Search the web** to preview results with a saved Brave or Firecrawl key. A preview requires no model and accepts an optional domain. Brave supports Web and News with 24-hour or seven-day filters. Firecrawl supports Web with an additional one-hour filter. Switch between **List** and **Grid** to browse results. Visible links load page titles and thumbnails where available, including YouTube video previews. Open the original from its title or choose **Save to Sources** to keep it in the case immediately. Use **More actions → Add to this job** to queue a page for capture on a job run. The result shows **Added to job** with a **Remove** action.

Enter an approved domain, then choose **Monitor this search** and **Save job**. Watson starts with capture-only output. Adjust the interval or select a model and analysis outputs as needed. Scheduled searches run while the case is open. If time has elapsed beyond the selected window, Watson widens the next search to leave an overlap and catch up. Results are limited to what the provider has indexed and returned.

Open **Run history** to see matches, new captures, updated or unchanged pages, capture failures, and whether the result limit was reached. Watson retries failed captures on later runs even if those URLs fall out of the search results. Review shows the reported date when supplied, along with first-seen and most recent capture times. For a known page or feed, configure it directly as a resource. Job captures using Firecrawl Scrape request a fresh copy.

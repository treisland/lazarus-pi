# Research jobs and resource reconciliation

[GitHub milestone 36](https://github.com/treisland/lazarus-pi/milestone/36)

For the case-level Search, Jobs, and Review workflow, see the [Research workspace guide](research-workspace.md). For one-time investigations, board generation, and claim review, see the [Watson guide](gumshoe-milestones.md).

A job is a case-scoped assignment with a task type, goal, source list, output preferences, model, and schedule. Ship on `feature/gumshoe-jobs`.

1. Add the Jobs dashboard, editor, schedule, and recoverable run history. Support Manual, Every X minutes/hours/days, Daily, and Weekdays while the case is open, with Run now and Pause.
2. Ingest RSS/Atom, public pages, direct and optional Firecrawl capture, supplied text, imported text excerpts, and selected case evidence. Keep dated source versions and skip repeats.
3. Review meaningful changes with cited proposals to attach a source, draft evidence, update a timeline, or flag a claim. Keep a reviewed baseline and group active updates.
4. Suggest matches for people and organizations based on names, aliases, and case context. Permit attaching, redirecting, creating a separate record, and previewing field changes.
5. Add opt-in discovery and Save as job from an investigation. Keep capture and review functional with local models. Closed-app scheduling belongs to a later milestone.

Verify three observed revisions to one advisory produce one open review item; verify distinct stories can be attached to one Person card and repeated imports cannot duplicate their citations.

## Try the milestone

Open an investigation and choose **Research → Jobs**. Create a capture-only job to check RSS or URLs without a model, or choose a configured model for draft outputs. Save optional Firecrawl and Brave Search keys under **Case → Settings… → Research provider settings…**. Brave discovery uses an explicit query and an optional domain. The desktop scheduler checks jobs while the case is open and uses local system time. Missed intervals coalesce into one due run. Run errors use bounded retries and appear in the job’s history.

## Follow a lead from a case item

On desktop or in a browser deployment with Research services enabled, right-click a card, evidence item, source, public link, or selected text and choose **Open-source research…**. Check the exact query under **Outbound request**. To read pages from one public site, choose **Crawl one public site** and review its starting URL and page limit.

Choose **Run now** to collect results, or **Save search** to reopen the query and refinements from the same case item. **Schedule with Jobs** asks you to approve the request and interval. In the browser, select **Allow in this tab** for that job. Saving a new draft leaves the approved schedule in place until you approve an update.

In **Research → Jobs**, you can stop an active run and see the scope and status of past runs. In **Research → Review**, choose which findings to save or attach to evidence. Saved sources keep the URL, capture time, and originating request.

The **Review** queue retains captured versions and pending proposals. **Save to Sources** stores the selected snapshot, including a YouTube transcript, without adding it to a board. From the saved preview, select a passage and choose **Create cited evidence on current board**. Use **Attach to existing evidence** to append a citation, or **Attach to a different card** when a proposal names the wrong evidence. Review a proposed timeline or card change before applying it. Captures made from pasted text or private evidence remain private in audience output.

Run `npm run test:gumshoe-jobs` for offline fixture coverage of RSS, Firecrawl, Brave discovery, model proposals, scheduling, source versions, and the desktop review journey.

## Limit which sources a job can use

Open **Research → Jobs → New job** or **Edit job**, then expand **Source trust rules**. Choose the rules for this job.

| Rule | Effect |
| --- | --- |
| **Verified sources only** | Under **Add resource**, select **Saved case source**. The job checks the linked source’s **Verification** field in this case. Only **Verified** sources qualify. |
| **Minimum source rating** | Choose a value from **1** through **5**, or leave **Any rating**. The job compares the minimum with the linked saved source’s **Reliability** rating. Unrated sources are skipped when a minimum is set. |
| **Approved publisher domains** | Enter up to eight domains, one per line. A configured web search is limited to the approved publishers, including their subdomains. For model web search, narrow the query to one approved scope. |

To run against assessed sources only, add the records as **Saved case source** resources and enable **Verified sources only** or set a **Minimum source rating**. Either rule restricts the job to qualifying sources already in this case. The job skips discovery and explains why in the run details. The search configuration stays available for a later run. The job reads the saved capture when available and may fetch the linked public page if the record has no saved text. Unlinked URLs, feeds, pasted text, and case evidence cannot qualify as saved sources.

For approved discovery, leave **Verified sources only** off and choose **Any rating**. Configure a web search and enter **Approved publisher domains**. A publisher match leaves a new source unverified until you assess it in **Sources**.

Save changes to the case before running a job that depends on a rating or verification change. Under **Latest run** or **Earlier runs**, expand **Source qualifications** to see which resources were **Qualified** or **Skipped**, with the reason for each. [Source assessment](source-library.md#assess-a-source-or-statement)

**Search a website** jobs can run without a seed URL. Supply a search query, an optional domain, and a result limit. Choose Brave Search, Firecrawl Search, or a compatible OpenAI model. The job runs the search each time, captures approved pages, and compares them with previous runs. When a domain is set, direct capture rejects redirects outside it. The search provider receives the query and domain. If analysis is enabled, the job’s model receives the captured material and included case context. A job that uses OpenAI model web search still needs Watson enabled when its output is capture-only.

## Live search and monitoring

[GitHub milestone 43](https://github.com/treisland/lazarus-pi/milestone/43)

Open **Research → Search** to preview results with a saved Brave or Firecrawl key. A preview requires no model and accepts an optional domain. Brave supports Web and News with 24-hour or seven-day filters. Firecrawl supports Web with an additional one-hour filter. Switch between **List** and **Grid** to browse results. Visible links load page titles and thumbnails where available, including YouTube video previews. Open the original from its title or choose **Save to Sources** to keep it in the case immediately. Use **More actions → Include in new job** or **Add to an existing job…** to queue a page for capture on a job run. While building a new job, the result shows **Added to job** with a **Remove** action.

Choose **Monitor this search** and **Save job**. Enter a domain if you want to limit the job to one site. The monitor starts with capture-only output. Adjust the interval or select a model and analysis outputs as needed. Scheduled searches run while the case is open. If time has elapsed beyond the selected window, the job widens the next search to leave an overlap and catch up. Results are limited to what the provider has indexed and returned.

Select a job to see **Latest run** and **Earlier runs**. Search run details show matches, new captures, updated or unchanged pages, capture failures, and whether the result limit was reached. Jobs retry failed captures on later runs even if those URLs fall out of the search results. Review shows the selected snapshot’s capture time and the reported date when supplied. For a known page or feed, configure it directly as a resource. Job captures using Firecrawl Scrape request a fresh copy.

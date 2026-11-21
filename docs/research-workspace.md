# Research workspace

Open **Research** in the case sidebar to find sources, schedule checks, and review captured material. Search, capture-only jobs, and review of existing findings work with Watson switched off. Watson is available separately for questions and model-assisted analysis. [GitHub milestone 46](https://github.com/treisland/lazarus-pi/milestone/46)

## Set up search

From **Case → Settings…**, choose **Research provider settings…**. Select **Brave Search** or **Firecrawl**, enter its API key, and select **Save key**. If you start in **Research → Search**, **Set up a search provider** opens the same settings. Brave offers Web and News. Firecrawl offers Web and supports a past-hour filter. A one-time search can span multiple sites. Monitoring a query requires an approved domain. The selected provider receives the query and any configured domain.

## Search and monitor

1. In **Research → Search**, choose a provider, enter a query, and select **Search now**. Use List to scan titles and excerpts or Grid to browse previews.
2. Select **Save to Sources** to keep the result link in the case. In the result’s **More actions** menu, select **Add to an existing job…** to use the URL in a saved job or **Include in new job** to start a capture job from selected results.
3. Choose **Monitor this search** to rerun the query on a schedule. Enter the approved domain, check the interval, and choose **Save job**. The case must be open for scheduled checks to run.

## Run and manage jobs

In **Research → Jobs**, select a job to see its latest outcome, issues, and earlier runs. Use **Run now** for a manual check. Scheduled jobs can be paused and resumed from the list.

Use **Archive job** beside **Edit job** in the selected job’s details. Confirm the archive if findings are still pending. The job keeps its history and findings. In the **Archived** filter, use the job’s **More actions** menu to choose **Restore job** or **Delete permanently**. Permanent deletion removes the job’s history and findings. Sources and evidence already saved to the case remain available.

Capture jobs collect pages, feeds, and text. For model-assisted work, open **Edit job → Analyze with Watson**, choose the outputs, and select a model. The selected model receives the captured material and included case context. Clear **Enable Watson AI** in **Case → Settings…** to turn Watson off. Jobs configured to use an AI model wait until Watson is enabled again. [Job setup and run details](gumshoe-jobs.md)

## Review captured changes

1. Open **Research → Review** for the case queue, select **Review** beside a job, or use **Review latest run** when its latest run has pending items. For an older run that records its review items, expand **Earlier runs** and choose **Review this run**.
2. Select a source. Check **What changed**, or **Captured excerpt** for a first capture. Use **Captured version** to switch snapshots and **Read captured text** to inspect the selected snapshot in full. Use the job and run filters to narrow the pending queue.
3. **Save to Sources** keeps the chosen snapshot in the case. **Mark reviewed** acknowledges the latest capture. A source stays in the queue while it has pending proposals. **More actions → Attach to existing evidence** adds a citation. Check Watson’s cited passage before choosing the proposed edit or **Dismiss proposal**.
4. With Watson enabled, use **More actions → Ask Watson** to stage the selected version. Check the destination model and remove any unwanted attachments in Watson before sending. [Watson usage guide](gumshoe-milestones.md)

### Review several jobs together

In **Research → Jobs**, check the boxes beside jobs with findings. **Select all visible jobs with findings** adds the jobs shown by the current Jobs filter. Choose **Review 2 selected jobs**, or the equivalent for your selection, to open one queue. **Filter by job** shows **Selected jobs (2)** and lets you switch to a single job or **All jobs**. Use **Back to jobs** to return with the still-pending selections checked. **Clear selection** clears the checked jobs.

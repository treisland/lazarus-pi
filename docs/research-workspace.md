# Research workspace

Open **Research** in the case sidebar to find sources, schedule checks, and review captured material. Search, capture-only jobs, and review of existing findings work with Watson switched off. Watson is available separately for questions and model-assisted analysis. [GitHub milestone 46](https://github.com/treisland/lazarus-pi/milestone/46)

## Set up search

From **Case → Settings…**, choose **Research provider settings…**. Select **Brave Search** or **Firecrawl**, enter its API key, and select **Save key**. If you start in **Research → Search**, **Set up a search provider** opens the same settings. Brave offers Web and News. Firecrawl offers Web and supports a past-hour filter. Both one-time searches and monitors can search the public web or be limited to a domain. The selected provider receives the query and any configured domain.

## Search and monitor

1. In **Research → Search**, choose a provider, enter a query, and select **Search now**. Use List to scan titles and excerpts or Grid to browse previews.
2. Select **Save to Sources** to keep the result link in the case. In the result’s **More actions** menu, select **Add to an existing job…** to use the URL in a saved job or **Include in new job** to start a capture job from selected results.
3. Choose **Monitor this search** to rerun the query on a schedule. Optionally enter a domain, check the interval, and choose **Save job**. The case must be open for scheduled checks to run.

After saving a job, return to **Research → Search** to see the results you were working with. Open **Recent searches** to revisit up to 20 searches stored with the case. Choose **View results** to revisit a saved result list, **Run again** to refresh it, or **Save as job** to set up a monitor. If an older entry has no saved results, run it again once.

## Run and manage jobs

In **Research → Jobs**, select a job to see its latest outcome, issues, and earlier runs. Use **Run now** for a manual check. Scheduled jobs can be paused and resumed from the list.

Use **Archive job** beside **Edit job** in the selected job’s details. Confirm the archive if findings are still pending. The job keeps its history and findings. In the **Archived** filter, use the job’s **More actions** menu to choose **Restore job** or **Delete permanently**. Permanent deletion removes the job’s history and findings. Sources and evidence already saved to the case remain available.

Capture jobs collect pages, feeds, and text. For model-assisted work, open **Edit job → Analyze with Watson**, choose the outputs, and select a model. The selected model receives the captured material and included case context. Clear **Enable Watson AI** in **Case → Settings…** to turn Watson off. Jobs configured to use an AI model wait until Watson is enabled again. [Job setup and run details](gumshoe-jobs.md)

## Review captured changes

1. Open **Research → Review** for the case queue, select **Review** beside a job, or use **Review latest run** when its latest run has pending items. For an older run that records its review items, expand **Earlier runs** and choose **Review this run**.
2. Select a source to see its full title, an inline preview when available, and the captured text. Check **What changed** for an updated capture. Use **Captured version** to switch snapshots. When only part of the snapshot is visible, expand **Read full capture**. Use the job and run filters to narrow the pending queue.
3. Use **Save to Sources** to keep the chosen snapshot, including a transcript. **Mark reviewed** acknowledges the latest capture without saving a source. A source stays in the queue while it has pending proposals. Check Watson’s cited passage before choosing the proposed edit or **Dismiss proposal**.
4. With Watson enabled, use **More actions → Ask Watson** to stage the selected version. Check the destination model and remove any unwanted attachments in Watson before sending. [Watson usage guide](gumshoe-milestones.md)

### Use a saved capture as evidence

**Save to Sources** saves the selected snapshot without creating a card or attaching a citation. Choose **View source** in the confirmation to open that snapshot. Choose **Show in Sources** to find it in the library, or select a passage and choose **Create cited evidence on current board** to place a card that cites the saved snapshot.

To use a capture with an existing card, choose **More actions → Attach to existing evidence** in Review. If the source is already saved, select the card and choose **Attach citation** in **Details → Source references**.

### After marking a capture reviewed

Choose **Undo** in the confirmation to restore its previous review state. **Follow this source** appears for eligible public links and adds the page to the job. If a Watson proposal is still pending, **View proposal** takes you to its captured version. The confirmation lasts eight seconds and stays open while you hover over it or focus one of its actions.

### Change the queue layout

Use **Compact**, the default, to scan more titles at once. **List** places a thumbnail beside the title and source. **Grid** puts the image above them. Switching layouts keeps the same source selected and saves your preference on this device.

### Read an article with a short capture

If the latest public capture has only a headline or excerpt, choose **Fetch article text** to try to get more context. When more text is available, the fetch saves a new version and keeps the preceding snapshot available for comparison. When the article text is unavailable, Review shows the search excerpt if one was saved. Choose **Open original** to read the article on the source website.

### Review several jobs together

In **Research → Jobs**, check the boxes beside jobs with findings. **Select all visible jobs with findings** adds the jobs shown by the current Jobs filter. Choose **Review 2 selected jobs**, or the equivalent for your selection, to open one queue. **Filter by job** shows **Selected jobs (2)** and lets you switch to a single job or **All jobs**. Use **Back to jobs** to return with the still-pending selections checked. **Clear selection** clears the checked jobs.

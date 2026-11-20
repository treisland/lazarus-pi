# Gumshoe Jobs and resource reconciliation

[GitHub milestone 36](https://github.com/treisland/lazarus-pi/milestone/36)

For one-time investigations, board generation, and claim review, see the [Gumshoe guide](gumshoe-milestones.md).

A job is a case-scoped assignment with a task type, goal, source list, output preferences, model, and schedule. Ship on `feature/gumshoe-jobs`.

1. Add the Jobs dashboard, editor, schedule, and recoverable run history. Support Manual, Every X minutes/hours/days, Daily, and Weekdays while the case is open, with Run now and Pause.
2. Ingest RSS/Atom, public pages, direct and optional Firecrawl capture, supplied text, imported text excerpts, and selected case evidence. Keep dated source versions and skip repeats.
3. Review meaningful changes with cited proposals to attach a source, draft evidence, update a timeline, or flag a claim. Keep a reviewed baseline and group active updates.
4. Suggest matches for people and organizations based on names, aliases, and case context. Permit attaching, redirecting, creating a separate record, and previewing field changes.
5. Add opt-in discovery and Save as job from an investigation. Keep capture and review functional with local models. Closed-app scheduling belongs to a later milestone.

Verify three observed revisions to one advisory produce one open review item; verify distinct stories can be attached to one Person card and repeated imports cannot duplicate their citations.

## Try the milestone

Open an investigation and choose **Jobs**. Create a capture-only job to check RSS or URLs without a model, or choose a configured model for draft outputs. Save optional Firecrawl and Brave Search keys in Gumshoe settings. Brave discovery uses an explicit query and approved domain. The desktop scheduler checks jobs while the case is open and uses local system time. Missed intervals coalesce into one due run. Run errors use bounded retries and appear in the job’s history.

The source inbox retains captured versions and per-resource outcomes. Use **Attach source** to append a citation to an existing evidence card, **Choose another card** to redirect an identity match, or review a proposed timeline or card change before applying it. Captures made from pasted text or private evidence remain private in audience output.

Run `npm run test:gumshoe-jobs` for offline fixture coverage of RSS, Firecrawl, Brave discovery, model proposals, scheduling, source versions, and the desktop review journey.

**Web crawl** jobs can run without a seed URL. Supply a search query, an approved domain, and a result limit. Choose Brave Search, Firecrawl Search, or a compatible OpenAI model. Gumshoe runs the search each time, captures the approved pages, and compares them with previous runs. Direct capture rejects redirects outside the approved search domain. Search providers receive the configured search query and domain, while the job’s analysis model receives the captured material. Capture-only output skips the analysis call.

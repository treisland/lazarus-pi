# Milestone 22: Source Library redesign

Status: implemented locally, automated regression checked, and user accepted November 17, 2026. Packaged verification for these changes remains separate.

See the [manual test guide](manual-test-20-23.md) and [verification record](local-test-report.md#milestones-20-23-local-implementation).

Make Sources a recognizable, searchable library of original material with a clear path to preview, inspect and add evidence to a board. Reuse the forest-green/mint visual direction and the Evidence Dossier inspector patterns from milestone 21.

![Source Library proof of concept](../design/concepts/true-holmes/source-library-poc.png)

## Scope

- A compact Sources header with source/usage counts, local search, sorting and grid/list controls. One Add source menu contains Import file, Link local file, Record audio and Add reference/link. Retain drag-and-drop as a visible source-import entry point.
- Responsive thumbnail cards around 240–280 px wide, wrapping into rows with consistent preview areas and card heights. Titles are limited to two lines; show filenames or domains separately and keep full URLs available in details with a copy action.
- Relevant previews: image thumbnails, video stills and durations, PDF first pages, bounded audio waveforms and website previews when available. Provide readable placeholders for unsupported, unavailable or unfetched previews. Reuse existing media/privacy/network behavior and avoid automatic remote-page fetching for metadata.
- Type filters: All, Images, Video, Audio, Documents and Links. Additional Missing files and Not on a board filters. A compact list view supports comparing filenames, dates, storage type and usage for larger collections.
- Each card shows type, readable title, filename/publisher/domain, storage type (Copied into project, Linked file or Web reference), evidence usage count and an overflow menu. Keep missing metadata quiet and make missing-file problems actionable through Locate / relink.
- Single-click selects a source and opens its details; double-click opens the relevant preview. Show a clear mint selection outline.
- A resizable Source Details panel with preview, editable title/metadata/context, original URL/file identity, preview/open-original actions and clickable Used by evidence entries. Add to board is the primary action, with destination selection when needed.
- Source import creates or reuses canonical source records; adding to a board creates the appropriate evidence/placement. Coordinate the inspector with milestone 21 and media viewing/shared-playback work so previews do not introduce overlapping audio.

## Follow source references and archive sources

Choose **Used by** on a source to open the evidence that references it. When a record appears on several boards, its **Related** tab lists the placements.

Select one or more sources and choose **Archive** in the selection bar. Undo restores the batch, and citations to archived sources still open their originals. Use **Archived** to restore sources or **Unused** to find sources without references. In either view, **Delete permanently…** opens a confirmation for eligible selected records. Referenced sources are protected, and original files are retained. Permanent deletion clears the investigation’s Undo history.

## Capture web pages

1. Save a public URL in **Sources → Add source → Add reference / link**.
2. Open the source’s overflow menu and choose **Fetch page**. Use **Refresh capture** to revisit a captured page, or **Fetch all** to fetch and refresh saved web links in sequence.
3. Watch progress in Grid or List. Each source shows its status and last successful fetch. If a fetch fails, open the capture status for the reason and retry.
4. Open **View capture** to read the extracted text. Earlier captures are available when retained. Fetching can replace a URL-only or previously fetched title with a publisher title and save a publisher thumbnail when available. Custom titles are preserved.
5. Choose **Ask Watson** on the source to discuss the saved capture. Watson fetches uncaptured links when the question is submitted.

Sources keeps up to eight distinct captures per link. This alpha offers individual and bulk page fetching. **Crawl related pages** is hidden. Publisher access restrictions and missing preview images can affect what is captured.

## Use a saved research capture

In **Research → Review**, choose **Save to Sources** for the selected capture or transcript. Select **View source** in the confirmation to read that exact snapshot. The preview offers **Show in Sources** to select the saved record in the library. Select a passage and choose **Create cited evidence on current board** to place it as a cited card on the active board. [Research workspace](research-workspace.md#use-a-saved-capture-as-evidence)

## Classify saved sources

Source details support **Case tags**, source-specific custom fields such as **Provenance**, and an independent **Review status**. These describe the source record. Evidence cards created from that source have their own classifications. [Classifying evidence and sources](classifying-evidence.md)

## Assess a source or statement

Select a saved source in **Sources** and use **Source assessment** in its details. Choose a **Source type**, set **Reliability** from **1 / 5** through **5 / 5** or leave it **Unrated**, enter an **Assessment reason**, and choose **Save assessment**. The source list and grid show the assessment, and their **Source type** and **Reliability** filters help find related sources. A statement or quote can have its own assessment in **Details**.

Use the source’s **Verification** field to record a separate decision. When you save newly discovered material, assess it and explicitly choose **Verified** before depending on it in a verified-only job. Assessments and verification belong to the current case. [Research job source rules](gumshoe-jobs.md#limit-which-sources-a-job-can-use)

## Link material provided by a person

Open the person’s **Details**. In **Statements**, choose **Link existing statement** to link a saved statement or quote, or **Add witness statement** to record a new one. In **Sources**, choose **Link existing source** for material the person provided. Select a title to open the shared record or one of its citations. **Unlink** removes the association and keeps the statement or source in the case.

## Acceptance criteria

The checklist below is for maintainer acceptance. Automated coverage is recorded in the verification record; unchecked items do not mean the feature is absent.

- [ ] Mixed source types form a responsive wrapping grid without horizontal overflow or raw URLs overwhelming card titles; grid/list views remain usable at supported smaller window sizes.
- [ ] Search, type/storage/problem/usage context, sorting and source counts reflect actual project data and work together without losing selection unexpectedly. Storage context must remain visible; dedicated storage filters are optional.
- [ ] Previews and placeholders identify each supported source type; missing linked files offer working Locate / relink actions. Preview generation is bounded and lazy for larger projects.
- [ ] Add source, import/link/record/reference and source drag/drop flows retain their existing file grants, copy semantics, limits, cancellation and failure handling.
- [ ] Single/double-click behavior, keyboard selection and preview navigation consistently target the intended source. Changing selection never shows stale metadata or previews.
- [ ] Add to board supports the intended destination and creates appropriate evidence with citations; Used by entries navigate to actual evidence and account for reused appearances.
- [ ] Metadata edits persist; full URLs/filenames remain inspectable and copyable. Automatic thumbnails retain established behavior, while remote page metadata is fetched only on request.
- [ ] Playback follows existing media contracts without simultaneous preview audio. Viewing or adding a source never grants audience approval or exposes private research.
- [ ] Light/dark themes, contrast, keyboard focus, resizing and reduced motion receive suitable automated checks and manual acceptance.

## POC provenance

Generated with the built-in imagegen tool. Prompt: a high-fidelity True Holmes Sources screenshot in dark forest-green and mint, with source search, sorting, type filters, grid/list controls and a three-column wrapping grid of eight mixed sources. Cards show media/document previews, readable titles, filenames/domains, storage and usage indicators. A resizable Source Details panel includes a selected warehouse video preview, Add to board, metadata fields, viewer/original actions and linked Used by evidence. A slim drop strip provides a source-import target. All sample files, metadata and counts are illustrative.

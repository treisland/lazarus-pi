# Case Desk start screen

[Milestone 15](https://github.com/treisland/true-holmes/milestone/15) · [Tracking issue #17](https://github.com/treisland/true-holmes/issues/17)

Status: integrated and locally verified in the alpha.2 candidate. Targeted verification passes 9 catalog/domain checks and 9 Electron journeys. The full 223-check local gate and all 15 packaged suites pass, including the nine Case Desk journeys. Maintainer manual acceptance remains pending.

## Outcome and design

Give True Holmes a calm launch screen for resuming an investigation or starting a new one. Prioritize getting back to the evidence quickly.

![Case Desk start screen POC](../design/concepts/true-holmes/05-case-desk-start-screen-poc.png)

The POC establishes hierarchy and a charcoal, warm ivory and restrained red visual direction. Its decorative evidence thumbnails are illustrative; production thumbnails should represent the user's actual boards. Keep the interface readable, keyboard accessible and usable at smaller window sizes.

## Initial scope

- Continue investigating: last project, board thumbnail, last-opened date and Resume action restoring the saved workspace.
- Recent investigations: thumbnails, names, folder locations, dates, pinning, search and removal from the list.
- New investigation and Open project: clear actions plus project folder/bundle drop using existing open/import flows.
- Explore a sample case: open an independent writable copy of the Harbor investigation.
- Recovery notice: show recoverable drafts with enough context to identify and open them.
- Reopen last investigation on launch: persisted opt-in preference, with Case Desk still accessible from the project menu.

Templates for Research, Timeline, People & Relationships and Story are a later follow-up outside the initial scope.

## Acceptance criteria

- [x] First launch offers useful New, Open and Sample actions without empty recent-project clutter.
- [x] Resume restores the intended project and saved workspace.
- [x] Missing, moved or unavailable project folders offer locate or remove actions.
- [x] Recent entries and pins persist locally; removing an entry never deletes project files.
- [x] New/Open/drop preserve unsaved-work and project-lock protections, including cancel and error paths.
- [x] Sample opens an independent writable copy without changing the source sample.
- [x] Recoverable drafts are visible; recovery never silently overwrites saved work.
- [x] Launch preference persists; a failed automatic reopen falls back to Case Desk with an actionable message.
- [ ] Keyboard navigation, contrast, smaller windows and reduced motion receive manual acceptance.
- [x] Start-screen workflows work offline.

## Implemented behavior and verification

First launch presents useful New, Open and Sample actions without empty recent-project clutter. The sample is an independent writable copy; new/sample investigations persist as recoverable managed drafts until the user chooses a project folder. Resume restores validated board/panel/selection/framing or story workspace context. Recent investigations use bounded previews of actual board geometry, with local search, persistent pins and removal that leaves project files intact.

Missing or moved folders offer Locate/Remove actions. Project-folder, project.json and .thbundle drops use native file capabilities and the existing validated open/import flows. Recovery rows include precise timestamps and identifying draft locations. Reopen last investigation is a persisted opt-in; unavailable or slow folders return to Case Desk with actionable status. Case Desk supports a compact launch window; entering an investigation restores the editor's normal bounds.

The checked acceptance items above reflect local automated verification, not maintainer approval. Run `npm run test:case-desk` for the 9 catalog/domain checks and 9 Electron journeys. These cover local catalog persistence, workspace restoration, independent samples, startup preference/fallback, missing folders, recovery, native-backed drops, cancellation, locks and late-attachment cleanup. The complete combined gate and packaged verification also pass; see [the test report](local-test-report.md). Keyboard usability, contrast, smaller-window comfort and reduced motion remain pending manual acceptance.

## POC provenance

Generated with the built-in imagegen tool. Prompt: a high-fidelity desktop UI mockup for True Holmes titled Case Desk, with charcoal background, warm ivory typography, muted red actions, a prominent Harbor resume panel, a sample-case panel, three recent investigation cards, New/Open actions and a reopen-last-investigation checkbox. Full interface screenshot without a device frame; case-file visual character and readable labels.

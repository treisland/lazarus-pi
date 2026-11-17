# Case Desk start screen

[Milestone 15](https://github.com/treisland/true-holmes/milestone/15) · [Tracking issue #17](https://github.com/treisland/true-holmes/issues/17)

Status: implementation in progress for the alpha.2 local build, explicitly added by the user. Automated and manual acceptance remain pending.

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

- [ ] First launch offers useful New, Open and Sample actions without empty recent-project clutter.
- [ ] Resume restores the intended project and saved workspace.
- [ ] Missing, moved or unavailable project folders offer locate or remove actions.
- [ ] Recent entries and pins persist locally; removing an entry never deletes project files.
- [ ] New/Open/drop preserve unsaved-work and project-lock protections, including cancel and error paths.
- [ ] Sample opens an independent writable copy without changing the source sample.
- [ ] Recoverable drafts are visible; recovery never silently overwrites saved work.
- [ ] Launch preference persists; a failed automatic reopen falls back to Case Desk with an actionable message.
- [ ] Keyboard navigation, contrast, smaller windows and reduced motion receive manual acceptance.
- [ ] Start-screen workflows work offline.

## POC provenance

Generated with the built-in imagegen tool. Prompt: a high-fidelity desktop UI mockup for True Holmes titled Case Desk, with charcoal background, warm ivory typography, muted red actions, a prominent Harbor resume panel, a sample-case panel, three recent investigation cards, New/Open actions and a reopen-last-investigation checkbox. Full interface screenshot without a device frame; case-file visual character and readable labels.

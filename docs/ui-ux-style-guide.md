# Lazarus PI UI and UX style guide

Use this guide for Case Desk, the investigation editor, and application settings. The editor uses theme tokens and compact controls so that evidence, connections, and citations stay visually prominent.

## Visual language

| Element | Pattern |
| --- | --- |
| Surfaces | Use `--canvas` for the workspace background, `--surface` for dialogs and interactive containers, `--panel` for secondary areas, and `--border` for separators. |
| Text | Use `--text` for actionable content and `--muted` for supporting copy. Use the existing system sans-serif stack for labels, forms, and instructions. Reserve Georgia for welcome and major dialog headings. |
| Actions | Use the shared `.primary` button for the main action in a group and the default button for secondary actions. Use `--accent`, `--accent-ink`, and `--accent-soft` for highlights and active states. |
| Layout | Use 8 px as a starting gap between controls, 16 px between related groups, and 24–28 px for spacious dialog padding. Let controls wrap at high interface zoom and keep overflowing dialog content scrollable. |
| Status | Pair color with text or a state label. Keep connection, claim certainty, and evidence colors meaningful when the workspace theme changes. |

Theme palettes and per-user appearance values live in the workspace appearance module. Use the existing appearance controls for theme, mode, accent, canvas treatment, and interface zoom. Story has its own audience styling. [Workspace appearance](workspace-appearance.md) · [Theme tokens](../src/workspace-appearance.mjs)

## Navigation and controls

- Keep project operations in **Case**, board operations in **Board**, and onboarding and workflow help in **Help**. Keep Settings and getting-started links visible on Case Desk.
- Use action labels that name the destination or effect, such as **Open Story**, **Save connection**, and **Test connection**. An ellipsis signals another choice or configuration screen.
- Use a dialog for short, focused tasks. Give it a visible title and close control, support Escape, and return focus to the trigger or destination when it closes.
- Use native buttons, checkboxes, and form labels. Mark the active tour step with `aria-current="step"` and toggles with their checked or pressed state. Keep focus visible in each theme.

## Onboarding and settings

- Give each tour step one task, a few short instructions, and a link to the relevant workspace. Label actions that create a sample copy before the user activates them.
- Keep **Use cases** available offline and use the same labels as the application. Put longer walkthroughs and feature-specific details in the repository guides.
- Group preferences by what they affect. Save simple toggles on change, surface failures beside the control, and use explicit save and test actions for provider connections.
- Name the provider receiving data at the point where the user sends evidence or enables audio playback.

## Review before shipping

Check Case Desk and the editor in light and dark modes, at the smallest supported window size, and with increased interface zoom. Walk through dialogs with Tab, Shift+Tab, Enter, and Escape. Check visible focus, reduced motion, long titles, empty states, and provider errors. In Story, review the audience preview and confirm that approved evidence and media appear as intended.

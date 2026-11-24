# Milestone 27: Workspace themes, accents and Gilded Noir

Status: user accepted November 17, 2026. Packaged verification pending.

![Gilded Noir proof of concept](../design/concepts/true-holmes/gilded-noir-poc.png)

## Appearance controls

Open Workspace appearance using the diamond icon in the editor's top bar, or Appearance on Case Desk. Select **Gilded Noir → Dark → Gold** for the black-and-gold workspace shown in the concept. Apply saves your personal preference. Cancel or Escape restores the previously applied settings.

- Themes: Forest, Graphite, Paper and Gilded Noir. Each supports Light, Dark and System modes. The existing light/dark shortcut remains available and switches to an explicit mode.
- Accents: theme default, Mint, Teal, Blue, Violet, Amber, Gold, Rose and a custom color. Accent shades coordinate button fills/text, selection backgrounds, active navigation, focus rings and attachment targets. Success, warning and error meanings remain independent.
- Canvas: Dots, Grid or Plain, with an intensity slider. Plain disables the intensity control.
- Neutral card treatment: Original, Parchment or Dark dossiers. Treatments affect default white cards only. Explicit evidence fills, title/body text overrides, tags and relationship colors retain their meaning. Selecting Gilded Noir from Original previews Parchment; Original can be chosen again.
- **Black-and-white media** previews photos, video, and their thumbnails in grayscale with a small contrast boost. It starts off and can be used with any theme. In the media viewer, choose **Show original color** for the current item. Story and exports retain their own styling.
- Reset appearance previews the initial settings. Apply confirms the reset; Cancel restores the prior preferences. Apply/Cancel stay visible while the controls scroll.

The shared palette covers Case Desk, editor/navigation, dialogs, source library, inspector and media viewer. Case Desk retains its serif case-file headings. The media stage retains a dark neutral background for viewing images/video. Gilded Noir uses charcoal rather than featureless black, warm ivory text and restrained matte gold controls; decorative torn-paper textures from the illustrative POC are not required UI assets.

## Persistence and data boundaries

Preferences are local app settings in `th-appearance-v1`, not investigation content. Existing `th-theme` light/dark preferences migrate to Forest with the established mode. Changing projects retains the personal workspace theme. System follows operating-system color-scheme changes and survives restart.

Live preview does not rewrite card colors, appearance overrides, source files, private flags, audience approvals or project history. Video elements remain mounted. Audience windows and offline stories retain their project-defined presentation styling; personal workspace card treatments are not an export setting.

## Manual testing

1. Open Appearance from both Case Desk and the editor. Try each theme and Light/Dark. Confirm the shared controls and dialogs remain readable.
2. Preview Gilded Noir, Dark, Gold and Parchment. Cancel; confirm the original workspace returns. Repeat and Apply; restart and confirm persistence.
3. Try custom very light and very dark accents. Check button text, active navigation, selection and keyboard focus. The app adjusts accent shades for readable contrast while keeping the chosen base color available in the picker.
4. Try System and change the OS light/dark setting. Test the quick light/dark shortcut afterward.
5. Change Dots/Grid/Plain and canvas intensity. Try Original/Parchment/Dark dossiers on neutral cards alongside explicitly colored cards and custom title/body colors. Confirm project styling remains saved unchanged.
6. Switch themes while viewing local media. Confirm no video restart, stale selection or lost viewer controls. Try the smallest supported window, keyboard Tab/Enter/Escape and reduced motion.
7. Preview Reset appearance, then Cancel. Reset again and Apply when ready. Confirm audience/offline story colors remain independent.

## Verification

Run `npm run test:workspace-appearance` for contrast/model and Electron workflow checks. `npm run check` includes these with the combined development gate. The existing portable executable has not been rebuilt; run `npm start` on `codex/roadmap-local-implementation` for user testing.

The complete development gate passed: `test-results/milestone27-full-check.log` ends with `FULL_CHECK_EXIT=0`. Three model checks and four Electron workflow groups cover theme/contrast combinations, preference migration, neutral-card boundaries, live preview/cancellation, video retention, System/restart, viewer styling and compact layout. Expanded Reset/viewer checks passed as well.
## Board card colors

On desktop or in the browser, open **Board options** and switch on **Color by card type**. The board shows an accent for each card type and preserves individual colors. Switch it off to hide the type accents.

Open **Board options → Card colors…** to preview the theme. **Apply theme** keeps individual settings. **Apply theme to all cards** replaces individual accent settings on the current board and adds type accents to cards with custom backgrounds. The dialog shows how many individual settings will be replaced. Use **Undo** to restore them.

## Board group colors

Use **Board options → Group colors…** to preview a tint and border for every group on the current board. Use the same swatches, custom picker, hex fields, and recent colors as Connection Defaults. Choose **Use theme colors** to reset the board. Gilded Noir defaults to a translucent warm fill and muted brass border.

# Milestone 24: Media fit and crop positioning

Fit options for images, local video, document previews and YouTube cards live under Evidence Dossier → Appearance. Audio has no image-fit controls.

- **Fit** shows the full media while preserving its proportions; the preview grows into the card's available area.
- **Fill** covers the available frame and crops excess content. Horizontal/vertical position controls choose the crop; local images/video/document previews also support dragging an explicit crop overlay and arrow keys. Escape finishes crop editing. Reset position centers the crop.
- **Actual size** displays native image/video preview pixels, centered and clipped within the media area. YouTube uses its standard 640 × 360 embed viewport because the original resolution is not available to the board.
- **Fit card to media** adjusts the card around the media's aspect ratio, retaining the title/citation area and existing 160–1200 width / 120–1200 height limits. It returns to Fit with a centered position.
- Choices belong to individual board placements, persist, duplicate with the placement and support Undo/Redo. Reused evidence on other boards retains its own settings. Original assets are unchanged.
- Detail pins use the rendered image transform for every fit mode and crop position. A detail outside the visible crop retains its original coordinates and the connection ends at the crop boundary until that detail is revealed again. Settings do not restart mounted local/YouTube players.

This milestone changes board media framing. The full-screen viewer retains its existing independent fit/zoom controls, and saved audience compositions retain their existing presentation framing.

## Acceptance and local testing

1. Add a large landscape image, portrait image and local video. Select each card → Appearance. Resize the card and confirm Fit uses the available space with no distortion.
2. Select Fill, adjust both crop sliders, drag with Adjust crop on board, and use arrow keys. Reset position, Undo/Redo, and confirm the crop follows the chosen location.
3. Select Actual size and confirm the original dimensions are clipped rather than stretched. Use Fit card to media and inspect the resulting card proportions.
4. Reuse evidence on a second board and confirm its framing is independent. Duplicate, save and restart; confirm settings survive.
5. Add detail pins to recognizable image/PDF details. Change fit, position and card size; pins must track the same content location. Check videos keep their existing playback position when changing fit.
6. Check a YouTube poster/player in each mode. Fit shows its entire 16:9 viewport; Fill/Actual size may crop player controls, so Open viewer remains available.

Status: implemented locally, automatically verified and user accepted November 17, 2026. Packaged verification remains separate.

Verification: `npm run check` passed (`test-results/milestone24-full-check.log`, exit 0). The focused `npm run test:media-fit` suite passes 3 model checks and 6 Electron workflow groups, including image/video/YouTube framing, crop drag/keyboard/cancellation, pins, Undo and save/restart. Connector and Source Library regressions passed after the final crop-boundary geometry adjustment.

Launch this branch with `npm start`. Select a media card, open **Appearance**, and use **Media fit**. The existing portable executable has not been rebuilt.

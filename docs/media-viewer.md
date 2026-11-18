# Side-panel and full-screen media viewer

[Milestone 17](https://github.com/treisland/true-holmes/milestone/17) · [Issue #19](https://github.com/treisland/true-holmes/issues/19)

Implemented locally; user testing pending. This is subsequent work beyond the previously packaged milestones 1–15 candidate. Run the workspace with `npm start`; the existing portable release does not contain these changes.

## Try it

YouTube board cards automatically display remote YouTube thumbnails and an explicit play button. Playback loads inline only after clicking Play. Card actions also open the larger viewer or YouTube. Existing linked reference cards gain this behavior automatically; newly added YouTube source cards use a larger video-friendly size. The embedded player and thumbnail resize with the available card area, including source and quote cards. Inline players pause when leaving the board, returning to Case Desk or opening the larger viewer. Thumbnail requests contact `i.ytimg.com` with no local referrer.

1. Select image or video evidence and choose **Open media viewer** in its inspector, or double-click its card. Source inspectors and original-source previews also offer **Open media viewer**. YouTube URLs attached to reference sources use the same action.
2. The board remains visible. While the viewer is open, selecting another media card on the board updates its current source. Selecting the same source again retains its player. Drag the viewer's left edge to resize, or focus that edge and use Left/Right (Home/End for bounds).
3. Select media in the thumbnail strip. Local image and video thumbnails are generated lazily from local bytes; YouTube board thumbnails are fetched separately from YouTube.
4. Use image zoom controls and **Fit**; scroll to inspect an enlarged image. Videos use native playback, seeking, volume and caption controls where supported by the file.
5. Choose **Full screen**, then Esc to return to the panel. The same player stays mounted, preserving playback position. A second Esc closes the panel. Closing, changing projects or returning to Case Desk disposes the player.
6. Opening a YouTube source in the viewer loads the embedded player directly from YouTube. Press Play in the player to start playback. **Open on YouTube** is always available, including when playback is disabled, blocked, offline or slow. The existing external-link confirmation applies.

Original-source previews remain available for creating cited excerpts. Media viewing does not approve content for audience delivery or change project files.

## Boundaries and verification

Local media uses the existing attached/linked file grants, limits and supported codecs. Missing or unreadable files show an actionable message; use the source inspector to Locate / relink. YouTube accepts validated watch, short, live and embed links; arbitrary URLs never become frames. Only the YouTube no-cookie embed origin is allowed by the editor CSP. Frames have no desktop bridge; external navigation/popups remain restricted. The embed request uses an application referrer instead of exposing local file paths, following [YouTube's client identification requirements](https://developers.google.com/youtube/terms/required-minimum-functionality#embedded-player-api-client-identity).

`npm run check` passed with the viewer integrated. `npm run test:viewer` passed again after final adjustments; `git diff --check` passed. The existing portable build was not rebuilt or verified for this milestone.

`npm run test:viewer` covers URL validation, media eligibility and six Electron workflows: attached image/zoom/fit/resizing, linked/missing media, actual local video playback across full screen and Esc, automatically loaded cross-origin enabled/disabled embed fixtures, cleanup, and YouTube board posters/inline playback/player retention/larger viewer actions. YouTube tests use controlled remote-frame fixtures; live YouTube playback, network conditions and provider restrictions require manual testing. The viewer suite is included in `npm run check` and future packaged verification.

POC: [media-viewer-poc.png](../design/concepts/true-holmes/media-viewer-poc.png).

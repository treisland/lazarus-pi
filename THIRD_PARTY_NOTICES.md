# Third-party notices

- Electron is distributed under its MIT license, with Chromium and other third-party notices included in the packaged application.
- PDF.js / pdfjs-dist is provided by Mozilla and contributors under Apache License 2.0. The installed package includes its LICENSE and notices. It is used locally for document rendering; no external PDF service is used.
- npm dependencies retain their own licenses in node_modules and packaged production dependencies.
- The outline icon paths in src/icons.mjs are original project artwork.

- ffmpeg-static 5.3.0 is licensed GPL-3.0-or-later. Its bundled separate FFmpeg executable is Gyan FFmpeg 6.1.1, licensed GPL v3. The complete package and binary license texts, exact build configuration, supplier/source URLs and SHA-256 provenance are retained in licenses/. The installed dependency also retains its binary LICENSE and README. FFmpeg runs as a separate bounded local process to decode/re-encode approved media; no system FFmpeg is required. See licenses/ffmpeg-provenance.json and the supplier build README for source/build provenance. Public redistribution must retain these notices and satisfy the corresponding-source requirements for FFmpeg and its enabled libraries; this local alpha does not publish a signed release.

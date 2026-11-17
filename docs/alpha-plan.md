# First working iteration

Target: True Holmes 1.0.0-alpha, tested locally on Windows. No CI or publishing in this iteration.

## Workflow

Define the research-to-story slice, specify behavior, implement small increments, verify locally, produce a portable desktop build, then collect maintainer feedback.

The source of truth is working behavior and local test evidence. Concept images in design/concepts/true-holmes illustrate direction, not precise specifications.

## Delivered slice

Create and inspect cards; connect and cite evidence; organize sections; save and reopen; build chapters/views; present through a separate audience window. Source imports, linking/relinking, recovery, and portable research round trips are part of the slice.

## Release gate

- Core references and Undo/Redo survive editing.
- Valid saves and recovery remain available.
- Referenced originals are included in complete research bundles.
- Audience data excludes private cards, notebooks, presenter notes, source metadata, paths, and original files.
- Actual packaged executable passes local workflow tests.
- Known limitations are recorded in README and test report.

## Next iteration candidates

Maintain a single evidence record with separate board placements; add camera-framed views and accessible rendered source excerpts; improve media previews; implement more complete focus restoration and presentation exploration history; test pilot investigations; improve import scale and long-term snapshots.

Adopt full SDLC/CI, protected branch policy, release signing, and wider OS validation after reviewing this working alpha.

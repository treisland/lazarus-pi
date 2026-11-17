# Audio/source review regressions

Independent review reproduced and corrected these behaviors:

- Caption cue playback and quotation require loaded, finite recording metadata and a range inside that recording. An out-of-range cue can remain imported for inspection, but cannot create a misleading timestamp citation.
- Editing imported SRT/VTT preserves the original format and filename and rebuilds timestamp navigation. Malformed edits show a validation message and retain the last valid saved transcript; they do not raise an uncaught event error or silently convert captions to plain text.
- Caption timestamp grammar requires MM:SS.mmm or HH:MM:SS.mmm (comma fractions are also accepted), with minute/second fields from 00 to 59. Plain TXT transcript content remains literal.
- Clicking a timestamp citation reopens its exact range. Timestamped quote cards' Preview original action also uses their cited source range; audio cards keep their explicit excerpt range.
- A source preview waiting on persistence verifies its controller, project, active source and selection before mounting. Old excerpt/backlink callbacks cannot act on a newer research context. Already-aborted viewers perform no reads or DOM changes; closed preview controls ignore further actions. Audio cleanup still flushes valid pending text only when the original project/source object remains current.

`node tests/audio-regressions.test.mjs` runs seven Electron regressions, including a one-second WAV with an out-of-range 60-second caption, SRT/VTT edits, invalid-caption recovery, precise quote/audio citation navigation, controlled slow-save navigation, initially aborted viewers and metadata-loading actions. `npm run test:audio` also passes the seven audio domain checks and existing seven recording/waveform/narration journeys. `npm run test:foundations` passes the existing ten source/reuse/presentation journeys. No microphone permission policy, audience sanitization, schema version or provider behavior is changed by this follow-up.

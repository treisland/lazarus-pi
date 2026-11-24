# Desk audio

Audio settings are available on the Case Desk and under Audio in workspace Settings. The application remembers the local mix for office ambience, music, and effects. Mute all desk audio temporarily silences these three channels. Use the speaker button beside Settings, the Toggle desk audio mute command, or Ctrl+Shift+M (Cmd+Shift+M on macOS). Evidence playback, recordings, and Watson voice use their own controls.

The app ships one ambience MP3 and three music tracks and WAV effects, including the custom thinking cue and four board navigation cues. Replace the starter board shuffle by supplying your own recording as `board-shuffle.wav`. Replace them with approved recordings in `src/assets/audio/` when ready. Keep editable WAV masters outside the runtime folder. The shipped files may be MP3 or WAV. For looping tracks, try the encoded seam in the app before shipping. For effects, use short mono files and leave enough headroom for the app's volume control.

`src/desk-audio-config.mjs` declares sound IDs, paths, channels, and event mappings. When replacing a recording or changing its extension, keep the sound ID and update its file path. The desktop and web builds validate the enabled asset paths. The web build includes the assets in its offline cache.


## Music titles and files

The Background music Track dropdown uses the `musicTracks` entries in `src/desk-audio-config.mjs`. Set each track’s `title` to the name users should see. Keep its `id` stable so that saved selections survive renaming. Update `file` when replacing or relocating a track within the bundled audio folder. `defaults.musicTrack` controls the track used by profiles without a saved selection.

A selected track loops. Shuffle starts another track when the current one ends and avoids immediately repeating a track. Preview plays up to 12 seconds at the music volume, even when the channel is off, and ends when Audio settings closes.

A transfer completion cue plays after a successful bundle import, export, or Sources intake that takes at least 1.5 seconds of processing. Board drops already have a placement cue.

Playback starts at the beginning of each file. Trim leading silence in the bundled copy when preparing a replacement, and keep the untrimmed master separately. Cues with `preload: true` begin loading after the first interaction. Music and ambience load when enabled or previewed.

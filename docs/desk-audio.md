# Desk audio

Audio settings are available on the Case Desk and in the workspace View menu. The application remembers the local mix for office ambience, music, and effects. Mute all desk audio temporarily silences these three channels. Evidence playback, recordings, and Watson voice use their own controls.

Two original synthesized MP3 loops and ten mono WAV effects ship as starter audio. They add about 3.1 MB to the app. Replace them with approved recordings in `src/assets/audio/` when ready. Keep editable WAV masters outside the runtime folder. The shipped files may be MP3 or WAV. For looping tracks, try the encoded seam in the app before shipping. For effects, use short mono files and leave enough headroom for the app's volume control.

`src/desk-audio-config.mjs` declares sound IDs, paths, channels, and event mappings. When replacing a recording or changing its extension, keep the sound ID and update its file path. The desktop and web builds validate the enabled asset paths. The web build includes the assets in its offline cache. Optional connection and restore cues can be enabled after supplying their WAV files.

export default {
  "defaults": {
    "masterMuted": false,
    "channels": {
      "ambience": {
        "enabled": false,
        "volume": 0.35
      },
      "music": {
        "enabled": false,
        "volume": 0.25
      },
      "effects": {
        "enabled": true,
        "volume": 0.25
      }
    },
    "musicTrack": "empty-office"
  },
  "musicTracks": [
    {
      "id": "after-hours",
      "title": "After Hours",
      "file": "./assets/audio/background-music.mp3"
    },
    {
      "id": "rain-on-colfax",
      "title": "Rain on Colfax",
      "file": "./assets/audio/background-music_02.mp3"
    },
    {
      "id": "empty-office",
      "title": "Empty Office",
      "file": "./assets/audio/background-music_03.mp3"
    }
  ],
  "sounds": {
    "navigation-tick": {
      "file": "./assets/audio/navigation-tick.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "navigation-up": {
      "file": "./assets/audio/navigation-up.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "navigation-down": {
      "file": "./assets/audio/navigation-down.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "navigation-follow": {
      "file": "./assets/audio/navigation-follow.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "office-ambience": {
      "file": "./assets/audio/office-ambience.mp3",
      "channel": "ambience",
      "loop": true,
      "enabled": true
    },
    "background-music": {
      "channel": "music",
      "loop": true,
      "enabled": true
    },
    "folder-open": {
      "file": "./assets/audio/folder-open.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "page-turn": {
      "file": "./assets/audio/page-turn.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "photo-place": {
      "file": "./assets/audio/photo-place.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "evidence-drop": {
      "file": "./assets/audio/evidence-drop.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "archive": {
      "file": "./assets/audio/archive.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "delete": {
      "file": "./assets/audio/delete.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "watson-start": {
      "file": "./assets/audio/watson-start.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "watson-reply": {
      "file": "./assets/audio/watson-reply.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "watson-done": {
      "file": "./assets/audio/watson-done.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "attention": {
      "file": "./assets/audio/attention.wav",
      "preload": true,
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "connection-made": {
      "file": "./assets/audio/connection-made.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "undo": {
      "file": "./assets/audio/undo.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "watson-thinking": {
      "file": "./assets/audio/watson-thinking.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "panel-open": {
      "file": "./assets/audio/panel-open.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "panel-close": {
      "file": "./assets/audio/panel-close.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "view-settle": {
      "file": "./assets/audio/view-settle.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "board-shuffle": {
      "file": "./assets/audio/board-shuffle.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    },
    "transfer-done": {
      "file": "./assets/audio/transfer-done.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "excerpt-saved": {
      "file": "./assets/audio/excerpt-saved.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "connection-removed": {
      "file": "./assets/audio/connection-removed.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true,
      "preload": true
    }
  },
  "events": {
    "board.navigation.peer": "navigation-tick",
    "board.navigation.up": "navigation-up",
    "board.navigation.down": "navigation-down",
    "board.navigation.follow": "navigation-follow",
    "audio.ambience.enabled": "office-ambience",
    "audio.music.enabled": "background-music",
    "desk.folder.opened": "folder-open",
    "viewer.page.changed": "page-turn",
    "desk.photo.placed": "photo-place",
    "board.evidence.added-by-drop": "evidence-drop",
    "items.archive.succeeded": "archive",
    "items.delete.succeeded": "delete",
    "watson.investigation.started": "watson-start",
    "watson.chat.reply.completed": "watson-reply",
    "watson.investigation.completed": "watson-done",
    "alert.actionable.shown": "attention",
    "board.relationship.created": "connection-made",
    "items.restore.succeeded": "undo",
    "watson.chat.waiting": "watson-thinking",
    "workspace.panel.opened": "panel-open",
    "workspace.panel.closed": "panel-close",
    "board.view.adjusted": "view-settle",
    "board.layout.rearranged": "board-shuffle",
    "files.transfer.completed": "transfer-done",
    "source.excerpt.saved": "excerpt-saved",
    "board.relationship.removed": "connection-removed"
  },
  "playback": {
    "navigationMinimumIntervalMs": 90,
    "attentionCooldownMs": 3000,
    "attentionTakesPriorityOver": [
      "watson-reply",
      "watson-done"
    ],
    "attentionPriorityMs": 425,
    "transferCueThresholdMs": 1500
  }
};

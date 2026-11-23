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
    }
  },
  "sounds": {
    "office-ambience": {
      "file": "./assets/audio/office-ambience.mp3",
      "channel": "ambience",
      "loop": true,
      "enabled": true
    },
    "background-music": {
      "file": "./assets/audio/background-music.mp3",
      "channel": "music",
      "loop": true,
      "enabled": true
    },
    "folder-open": {
      "file": "./assets/audio/folder-open.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "page-turn": {
      "file": "./assets/audio/page-turn.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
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
      "enabled": true
    },
    "archive": {
      "file": "./assets/audio/archive.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "delete": {
      "file": "./assets/audio/delete.wav",
      "channel": "effects",
      "loop": false,
      "enabled": true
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
      "channel": "effects",
      "loop": false,
      "enabled": true
    },
    "connection-made": {
      "file": "./assets/audio/connection-made.wav",
      "channel": "effects",
      "loop": false,
      "enabled": false
    },
    "undo": {
      "file": "./assets/audio/undo.wav",
      "channel": "effects",
      "loop": false,
      "enabled": false
    }
  },
  "events": {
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
    "items.restore.succeeded": "undo"
  },
  "playback": {
    "attentionCooldownMs": 3000,
    "attentionTakesPriorityOver": [
      "watson-reply",
      "watson-done"
    ],
    "attentionPriorityMs": 425
  }
};

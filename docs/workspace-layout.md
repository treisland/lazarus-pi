# Collapsible panels and Focus mode

Branch: `codex/panels-and-focus-mode`.

## Controls

- **Navigation ‹** collapses the sidebar into an icon rail. Tooltips identify each destination; Add evidence and the board chooser remain available. Use the hamburger button to expand it.
- **Details ›** collapses the right panel. Use the vertical Details/Media tab on the right edge to restore it. Selecting another card keeps its selection without reopening the panel. The media viewer also has a collapse button.
- Resize navigation with its boundary handle or the Left/Right arrow keys while that handle is focused. The existing inspector resize handle works independently. Widths and collapse preferences are stored locally; they do not modify investigation data.
- **Focus** enters Focus workspace and preserves the current screen position and zoom. Its adjacent dropdown offers **Focus selection**, which frames selected visible cards after expanding the workspace. The card context menu also offers Focus selection.
- Focus hides both panels, the top bar, headings, filters and connection-default controls. A floating toolbar retains Exit focus, Add evidence, Connect, Fit selection and save status. Zoom and the optional minimap remain available.
- **Ctrl+Shift+F** toggles focus outside text fields/dialogs. **Escape** exits focus after any active editor, media viewer, menu or connection gesture has handled Escape first. The explicit Exit focus button is always available in ordinary focus view.
- **Show details** in a card's context menu opens a temporary inspector overlay during focus. Appearance actions use that same overlay. Media opens in its own focus overlay. Closing these overlays keeps focus active and leaves the normal panel preferences unchanged.
- Focus also works on Evidence and person-associated-evidence pages. Board-only Connect/Fit controls are hidden there; Details opens the selected record in a temporary editable inspector. Moving to an unsupported page or Case Desk leaves focus.

Exiting restores the previous panel configuration and keeps the current board position after panning. Return view remains valid across panel-origin changes. Focus itself is temporary and is not restored at startup; normal panel preferences and widths persist. Layout changes do not enter content Undo history or alter saved story compositions.

## Manual testing

1. Open an investigation and select a card. Collapse each panel independently. Check its screen position and zoom stay fixed, and selecting another card does not reopen details.
2. Use the icon rail to switch pages and boards. Expand navigation and resize it, then resize the inspector. Confirm keyboard resize changes panel width without moving selected cards or changing the save state.
3. Collapse one or both panels, enter Focus, and exit. Confirm the exact previous panel state returns. Try Ctrl+Shift+F and Escape.
4. Select one or several cards and use Focus selection. Pan/zoom, exit, and confirm the camera is kept. Try Return view to deliberately restore the previous framing.
5. In focus, add a note, edit through its context menu, cancel an edit with Escape, and open Show details/Appearance. Close the temporary inspector. Ensure the first Escape cancels the editor rather than leaving focus.
6. Open image/video media while there are unsaved changes. Verify the media overlay appears, Escape closes it first, and focus remains active. Exercise the viewer's full-screen control and its collapse button.
7. Focus a person's associated-evidence page. Search/filter, play audio, inspect a result, and exit. Verify existing associations and media are unchanged.
8. Reload with panels collapsed, and reload while focused. Preferences should persist, while focus starts off with a usable navigation/exit path. Repeat at a narrow window size and with a dark theme.

Automated command: `npm run test:workspace-layout`. The full source gate and packaged runner include the new Electron suite. User manual acceptance remains separate from automated verification.

## Ranked board navigation

Click **Browse hierarchy** on a board to open the navigation rail. Existing board sections act as group cards. Create sections from the board’s section controls and use their member controls to assign cards. To nest a section, select it and choose **Set group parent** in the rail. Open a group, choose **Add rank**, then select a member and choose **Set card rank**. **Edit ranks** lets you rename, reorder, or remove tiers.

- In a group overview, use Left and Right to browse groups. Enter opens the focused group. G returns to its parent and focuses the group you opened.
- Within a ranked group, use Left and Right for peers, Up and Down for ranks, and 1–9 to jump to a tier. Home and End go to the first and last visible ranked cards, or the first and last groups in an overview.
- On an individual card, Enter opens its connections. Use the arrows and Enter to follow one, or click its entry. Backspace retraces a connection. Escape closes the connection picker or exits hierarchy browsing.
- The rail shows the current scope, rank, and position among peers. Ranks keep their shortcut numbers when a filter hides their cards.

Use the rail’s **Navigation sounds** button to mute the cues independently. Replace the four navigation files in `src/assets/audio/` with your own WAV clips, or edit their paths in `src/desk-audio-config.mjs`. Restart the desktop app or rebuild the browser app after changing the config.

### Try it in The Harbor Archive

Open a fresh sample from Case Desk, switch to **People & places**, and click **Browse hierarchy**. The board overview includes **Harbor Operations**, **Archive & Records**, and **Gate incident evidence**.

1. Press **Enter** twice to open **Harbor Operations**, then **East Gate Crew**.
2. Press **2** for the **Attendants** rank, then **→** to go from Eleanor Hayes to Ada Bell.
3. Press **↑** to reach Jonah Mason. Press **Enter** and choose **Consulted → Mara Quinn** to visit an unranked card in **Archive & Records**.
4. Press **Backspace** to return to Jonah. Press **3** or **End** to reach Theo Reed in **Trainees**. Press **Enter** and follow **Listed on → East Gate crew roster** to see the evidence for his rank.
5. Press **Backspace** to return to Theo. Press **Home** to jump to Jonah, then **G** twice to return to the board overview.

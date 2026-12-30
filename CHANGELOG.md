# Changelog

All notable changes to **Acorn Crossing** should be recorded here to guard against regressions across branches and merges.

## [Unreleased / Merged `main` + Polish] - 2026-12-29

### Merged Gameplay & World Expansion (`origin/main`)
- **Chapter 2 (Winter) & Chapter 3 Storyline**: Transition after Fall Day 15 to Winter Day 1 with snowfall, snowdrifts, warmth/cold HUD badge, winter-dormant flora, and full Chapter 2 & 3 slideshow endings.
- **Oak House & Interior Furniture**: Free placement, `[Q]` pick-up, and `[X]` destroy for placed items inside the Tent and Basic Oak House (`Sleeping Bag`, `Woven Basket`, `Big Box` 10-slot hamper with visible stored items).
- **9 Villagers & Cottages**: Added villager houses, arrival waves, Cliff pets, Sweetpea's 5-day Traveling Post shop, Notebook People/Pets directory pagination, and craftable Village Mailbox with day-before arrival letters.
- **Tools & Cooking**: Added `Flimsy Axe` (`+1` stick bonus), `Flimsy Shovel` (hollow oak trunk), `Campfire`, `Grilled Mushroom`, and `Berry Stew`.

### Art, Economy & UX Polish
- **Prologue & Natural Resource Art**: Updated `prologue_storm.jpg` and `concept_art.jpg` to the two-part acorn hero design (and removed the old tree-root door from `concept_art.jpg`); replaced `grass_tuft.png` and `pine_needles.png` with unbundled, natural illustrations.
- **Chapter 1 Economy**: Grass tufts now have 3 charges and yield `+2 Tall Meadow Grass` per gather; balanced Home clearing spawns (`6 Leaves, 6 Sticks, 6 Grass`) and meadow forage density (`16` nodes/cell) to encourage exploration without grinding.
- **Simplified Controls & HUD**:
  - Unified `[Space]` for Maple Leaf (`summon → mount → fly → land`), with `[C] Dismount` shown in the bottom-left legend.
  - `1–5` hotbar keys select slots and (when pressed again while active) use/eat/feed/place the item; `[E]` stays dedicated to world interaction.
  - Added hand-drawn satchel & folded map icons to `BAG [Tab]` and `MAP [M]` HUD buttons, condensed the controls legend to 2 lines, and hid background HUD cards when modals (`Bag`, `Woven Basket`, `Shop`, `Mailbox`, `Notebook`) are open.
  - Added a **Controls** tab inside the Map / Notebook modal listing every key binding (`WASD`, `E`, `1–5`, `R`, `F`, `Tab/I`, `Space`, `C`, `Q`, `X`, `M`, `N`, `Esc`).
  - Added multi-touch virtual joystick & context-aware action buttons (`TouchControls.ts`) for phone & tablet play without a keyboard.
  - Added a 2.7s sleep-to-morning animation (`z Z z` drift, moonlit fade, sunrise wake banner) with input lock & post-wake cooldown so pressing `[E]` twice cannot skip an extra day.
- **World Visuals**: Added animated lake shimmer ripples on Pinecone Lake, natural ferns/leaves along zone seams, `Claud's Rubber Boot` map label spacing, and `Woven Basket` naming consistency.
- **Test Coverage**: Added `tests/smoke.py` (`npm test`) covering Title → Prologue → Clearing, HUD/modal isolation, `[E]` hotbar use, `[Space]` Maple Leaf mount, Bag/Crafting (`Woven Basket`), and Notebook Map/People directory.

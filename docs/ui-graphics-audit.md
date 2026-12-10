# Cast Club: UI/UX & graphics engineering audit

The design baseline is the **existing Cast Club fishing game**, not a generic
game UI. Keep the Thai labels, pixel-art style, forest-green and cream palette,
real locations, species artwork and account saves.

## Existing systems retained

- SPA navigation keeps one header, one audio instance and cached game screens.
- Responsive grids, safe areas, custom pagination and no-document-scroll rules.
- The shared modal/dialog, real fish data, manual sales and quests.
- Guest save data persists in this browser via localStorage. Online account
  save syncing is not yet implemented (the auth integration has placeholders).
- Unique authentic fish portraits: missing art is deliberately left unassigned,
  never substituted with another species' illustration.
- Existing reduced-motion and keyboard input support.

## Targeted improvements

- PR 8: replace platform-native dropdown lists and switch/slider appearances
  with Cast Club CSS controls without changing filter logic or save formats.
- PR 9: reserve meter/retry space so the fishing scene and rod cannot resize
  when the minigame starts; opt-in automatic selling of new catches only.
- This PR: draw the rod at device pixel density (capped at 2400 backing
  pixels wide for memory control), keeping identical logical coordinates;
  decode the next real location image before switching; on failed load retain
  the previous or default river scene instead of showing a blank viewport.
- Reconcile CSS dropdown labels when JavaScript resets filters or recreates
  a modal with an existing selection.
- Replace remaining orange focus styling with Cast Club green, retaining
  keyboard-visible focus and removing persistent touch outlines.
- Preload the two used Kanit font weights to reduce first-paint text shifts.

## Verification and boundaries

- Test fishing phases, stable scene and rod geometry, minigame and retry,
  filters, dialogs, keyboard, mobile/tablet/desktop, portrait mapping,
  money/XP/museum, cached SPA navigation and screen scroll.
- Automated browser checks: Chromium, Firefox, WebKit, device scale factor 2.
  Build and refresh-route checks: Cloudflare Workers and Pages.
- Game logic, fish rates, save schemas other than opt-in auto-sell preference,
  scene artwork and all species records remain unchanged.
- The catalog has many more species than finished individual fish portraits.
  Missing illustrations need genuine dedicated art; do not fabricate or repeat
  existing fish art to fill empty cards.
- Actual production Cloudflare deployment and physical iPad Safari need
  confirmation after the dependent pull requests merge and deploy.
- Unrelated generic screens such as RPG equipment or a pause menu are not
  introduced where they do not apply to this fishing game.

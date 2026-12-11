# Cast Club

Cast Club is a Thai-language fishing game with 13 fishing locations. Cast with the action button or Space, then reel when the needle crosses the striped zone. Landed fish go into storage and their records appear in the museum.

## Play locally

Start `python3 -m http.server 3000` in the repository and open `http://localhost:3000/`. The game uses native HTML, CSS, JavaScript modules and Web Audio. The artwork and fonts are bundled. Guest play requires no application server or npm dependencies.

| Page | Address |
| --- | --- |
| Fishing dock | `index.html` |
| Tackle shop and fitting room | `index.html#shop` |
| Fish storage and sales | `storage.html` |
| Species museum | `museum.html` |
| Daily tournament and local standings | `tournament.html` |

On short screens the dock keeps casting and reeling in view. The field guide, quests, and recent catches have their own buttons. The location picker, fish guide, shop (rods/lures), storage, museum, and tournament challenges/standings use local horizontal scrolling, with no scrollbar or page controls. The guide restores its search, rarity and scroll position when returning from fish details. All four consumable bait packs fit on one screen. Headers, navigation, filters and the document remain fixed. A bulk sale applies to all entries matching the current filter. The confirmation shows the quantity and price.

Each illustrated species has its own entry in `js/portraits.js`. The game shows text for species without a matching portrait. When adding art, verify the Thai catalog name and identifying features and register a separate file in `assets/fish/`. River, Sea, Deep Sea, Sky Realm, Lava, Candyland and Ancient Sea portraits use `<location>-<questIndex>-<git-blob-sha-prefix>.webp`; when artwork changes, remove the superseded path and register the new one so browser and CDN caches cannot serve the previous image.

Use the speaker to mute the game. The angler profile contains volume, habitat ambience and motion settings. Synthesized sound starts after an interaction. Optional Google sign-in uses the Firebase configuration in `auth.js`. That configuration is empty by default.

## Tackle and bait

The shop has 12 permanent rods, 13 permanent lures and four packs of the same consumable bait. The fitting room previews every combination on one responsive screen, quotes only missing equipment, and buys and equips the chosen pair in one locked save change. Owned equipment is free to equip again. A standard cast uses one bait when it starts; Hunter, Titan, Leviathan and Sovereign use 2, 3, 4 and 5 respectively. A retry uses five for the same escaped fish. A cast keeps its gear through reeling even if the player visits the shop. A retry requires a rod that supports that fish’s weight.

New and existing accounts receive the bamboo rod, wooden float and 10 bait once. The automatic refill limit starts at 10 and increases by two per level. Below it, one bait returns every five minutes at level 1, decreasing by approximately 7–8 seconds per level to a minimum of 90 seconds at level 30. Offline refills use the interval saved with the timer. Legacy five-minute timers settle elapsed time at the old rate before converting the remaining fraction to the current level's interval; level-ups also preserve that fraction. The shop displays actual bait stock / automatic refill limit (for example, 44/32), including when players buy and keep bait above the refill limit. With zero bait and less than 1,000 G for the smallest pack, the shop can give one emergency bait every five minutes.

Rod limits apply to the natural species and status weight ranges. Status weight multipliers are normal ×5, gold ×7, emerald ×10, diamond ×14, crystal ×19 and rainbow ×25; their relative roll weights are unchanged. The maximum active base weight is 6,666 kg, so the new maximum catch is 166,650 kg. The four late-game standard rods (Dragon, Abyss, Celestial, Cosmic) derive their caps from the maximum active species at normal, emerald, crystal and rainbow respectively. Specialist rods guarantee 100, 500, 1,500 and 3,000 kg respectively and retain their lower caps. They target farming rather than rare collections: relative mythical, secret and cosmic draw weights are multiplied by 0.7, 0.025 and 0.005 before normalization. Dragon/Abyss/Celestial/Cosmic luck is +100/+250/+500/+1000% to the relative tier-weight formula, not a direct catch probability. Prices and historical catches are unchanged. Existing catches and records retain their original weight; only new casts use the updated rules. Luck adjusts the relative draw weights by rarity. The five specialist lures target heavier fish, special statuses, Secret/Cosmic fish, bite time or reel-zone width. All catch records, sales, quests and tournament progress use the landed weight.

### Location buffs and live odds

The first 15 minutes of every UTC half-hour slot are boosted; the next 15 minutes are a break. The integer Unix slot selects the location by modulo the current catalog length and a deterministic 32-bit hash selects level 1/2/3 with nominal weights 90%/9.9%/0.1%. The round never restarts at midnight. All clients on the same catalog version and correct clocks agree. Adding locations changes the modulo rotation at deployment; coordinate catalog releases if continuity across versions matters. Client time and future buffs are predictable/manipulable, not server-authoritative.

The shared fishing pool multiplies the existing per-species rarity weight (including legacy count rescaling) by (1 + (rod luck + lure luck)/100 * tier/6), the applicable rod rarity-focus and specialist lure factors, status weight and the eligible natural weight mass. The normalized pool is used by the draw and fitting room. Giant takes the greater of two conditional weight draws. Each successive buff uses nondecreasing likelihood ratios by rarity, so higher tiers cannot lower any upper-tail rarity probability for an eligible loadout. Base rarity weights, equipment prices and specialist lure bonuses are unchanged; rod luck and bait costs follow the balance rules above; status multipliers and rod caps follow the weight rules above. Secret/Cosmic boost weights have been moderated to address near-certain high-rarity combinations; level 3 still excludes common fish.

A paid cast persists its original result, equipment, luck and buff slot in a document-scoped receipt. Escape permits one paid retry at a time, retaining the specimen; landing consumes the active receipt before another call can settle it. Reopening the page abandons the old attempt (as before); guest progress is local. Web Locks or an IndexedDB write transaction serialize same-origin save mutations when available. On a browser lacking both, cross-tab concurrency is not guaranteed. Quest and tournament keys remain separate localStorage records; this is not a crash-atomic server transaction. The fitting room shows odds for the next cast, not a reroll of an active specimen.

Run `node scripts/test-tackle.mjs` to validate all 13 × 12 × 13 × 4 = 8,112 loadouts, upper-tail probabilities, countdown boundaries and receipts. `node scripts/simulate-buffs.mjs` compares the old/new buff weights, with seeded landed-catch samples, across every gear/map combination. The simulation assumes every cast lands, excludes gifts and quest rewards, and uses the existing 100 G unit bait cost times the rod’s consumption. Actual success rates, device performance and long-term economy require playtesting.

### Economy sample

Run `node scripts/simulate-tackle.mjs` for a seeded simulation of 2,028,000 landed fish across every rod, lure and location. Use `--all` for all gear pairs. This sample visits the 13 locations equally, lands every cast, sells the catch and pays 100 G per bait (1–5 per cast). Gifts, retries, buffs and quest rewards are excluded.

The earlier numerical sample used the previous status multipliers and equipment caps; rerun the simulation for the current balance instead of treating those historical figures as current. XP above 2,000 kg still follows its gentler curve. The daily 50,000 kg tournament target and its rewards are unchanged, and completion times depend on reeling success, location and buffs.

## Save data

Progress, inventory, quests and tournament scores use `localStorage`. Existing saves work on the same browser and origin. Switching to a new domain starts a separate local save. Cloudflare Pages redirects the previous Thai HTML paths to the English page addresses using `_redirects`.

## Tests

GitHub Actions validates the static build and starts browser tests for pull requests and pushes to `main`. The Chromium suite exercises casts, retries, sales, saved games, sound and tournament progress. Layout checks run in Chromium, Firefox and WebKit across 30 viewport sizes, including rotated phones, small tablets and ultrawide displays.

```sh
python3 -m pip install "playwright==1.56.0"
python3 -m playwright install chromium
python3 -m unittest discover -s tests -v
```

Set `CHROMIUM_EXECUTABLE` to use a system Chromium binary. To run the layout suite in another installed Playwright browser, set `BROWSER_ENGINE=firefox` or `BROWSER_ENGINE=webkit` and run `python3 -m unittest discover -s tests -p test_viewports.py -v`. The workflow can also be started from the Actions tab.

## Deploy to Cloudflare Pages

Connect `tanawutmalirum29-ux/Fishing` from **Workers & Pages → Create → Pages → Connect to Git**. [Cloudflare dashboard](https://dash.cloudflare.com/)

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Production branch | `main` |
| Root directory | Repository root |
| Build command | `node scripts/build-pages.mjs` |
| Build output directory | `dist` |
| Environment variables | None required for guest play |

The build copies the game entry points, modules, fonts, artwork, styles, `_headers` and `_redirects` into `dist/`. It checks local page links before deployment. Use the `pages.dev` address supplied by Cloudflare. With Git integration and automatic production deployments enabled, pushes to `main` deploy to that project.

```sh
node scripts/build-pages.mjs
python3 -m http.server 3000 --directory dist
```

For an existing Pages project, set the build command and output directory above, or use `npx wrangler pages deploy dist --project-name PROJECT_NAME` after signing in to Wrangler.

Kanit, Archivo Black and Bootstrap Icons include their licenses in `assets/fonts/`.


## Deploy PR previews with Cloudflare Workers

Cloudflare **Workers Builds** uses the Preview command to deploy non-production branches, including this pull request. Use **Settings > Build** on the Worker connected to this repository:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | Repository root |
| Build command | Leave blank (the Wrangler custom build runs the static build) |
| Deploy command | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` |

`wrangler.jsonc` defines the Workers Static Assets directory (`./dist`), runs the five-page build and includes the required `previews` block. The `_redirects` and `_headers` files are copied into the static assets directory for both Pages and Workers. If the existing Worker has a different name in Cloudflare, change the `name` field in `wrangler.jsonc` to match that Worker before production deployment. PR preview builds do not deploy to production.

Cloudflare Pages remains supported with the separate settings above; it uses `dist` as its output directory.


## Worker refresh and fish portrait integrity

Cloudflare Workers Static Assets uses `html_handling: "auto-trailing-slash"`.
This is important for Safari: refreshing `/` must serve `index.html` as
`text/html`, not a download. The GitHub Actions **workers-routes** job runs
a local Wrangler Worker and verifies GET and HEAD requests, content types,
normal page routes, and the absence of attachment responses. A live
Cloudflare deployment still needs to be checked after merging.

The active catalog has **585 distinct fish across 13 locations**, exactly 45 per location (10 Common, 10 Rare, 10 Epic, 6 Legendary, 4 Mythical, 3 Secret, 2 Cosmic).
The game includes **342 unique WebP portraits**, including all 45 fish in each of River, Sea, Deep Sea, Sky Realm, Lava, Candyland and Ancient Sea, and all 26 Cosmic fish across the game. The other **243 active fish**
must display without a picture until their own illustrated assets are made.
The old name/rarity-based fallback art was removed by PR #1; do not
reintroduce it to disguise missing artwork. The trim retires 296 unillustrated species, adds eight distinct variants using existing same-location/tier weight ranges, and preserves the previous aggregate rarity probabilities. Retired and unknown fish are permanently removed from saved inventory, museum, recent catches and pending receipts. A versioned migration resets aggregate catch count, total weight and heaviest catch once for every pre-migration save (old sold catches cannot be separated accurately); valid species records, player XP, money, tackle and other account progress remain. New catches accumulate normally across reloads. Saved species quests that can no longer be completed are replaced individually, obsolete quest archives are deleted, and surviving quest IDs and other saved progress remain intact. See
`docs/fish-art-coverage.csv` for all species and their exact art status.

Run `node scripts/audit-fish-art.mjs --check-report` to verify that
each asset belongs to exactly one fish, no binary art files are duplicated,
and all 13 location catalogs are covered. After adding legitimate new
art, register it in `js/portraits.js` and regenerate the report with
`node scripts/audit-fish-art.mjs --write-report`.

## Single-page navigation (no reload between screens)

All five Cast Club screens are embedded in `index.html` and routed in the browser with
`#game`, `#shop`, `#storage`, `#museum`, and `#tournament`. The shared top bar,
account, audio graph, saved game state and fishing scene remain mounted across
navigation. The browser's Back and Forward buttons follow the screen history;
refreshing a route such as `/index.html#museum` restores that screen.

Former bookmarks `storage.html`, `museum.html`, and `tournament.html` now
redirect once to the relevant hash route in the one-page app. The Thai legacy
URLs still route to those compatibility entrypoints. No new backend is needed.

When modifying navigation, use hash links (`href="#storage"` etc.) inside the
SPA to avoid causing a full document reload. `js/spa.js` is the only browser
entrypoint; the other views are templates and their controllers initialize once.

## Returning from another app or switching tabs

The SPA paginator never measures an off-DOM screen or renders an empty list
from invalid dimensions; it rerenders the active screen once its layout has
settled, including rapid tab changes on iPad Safari. The regression suite seeds
nonempty collections and quests and tests repeated navigation (rather than
testing an empty account only).

Quest generation is lazy so opening Cast Club does not allocate the full
17k-entry active quest catalog. Existing gameplay/quest IDs and persisted save data
remain unchanged. Static artwork/fonts have a one-hour browser cache; HTML and
scripts still revalidate so future deploys become available promptly.

The tab icon is the Cast Club bobber in standard ICO/32-pixel PNG formats with
an Apple touch icon; all are included in the Workers/Pages `dist/` build.

## Stable fishing view and automatic sale

The reel meter and retry button occupy the same permanent slot in the fishing
console. The scene image and rod canvas do not resize when moving between
ready, casting, waiting, reeling, caught and escaped phases, including iPad
Safari and small landscape viewports. Touch taps do not retain an orange
outline; hardware keyboard navigation keeps an accessible green focus ring.

Storage includes **ขายอัตโนมัติ** (automatic sale). It is disabled by default
for all existing and new saves. Turn it on and choose the **maximum rarity**
to sell: any *new* catch from Common through the selected level (inclusive)
is sold immediately at the same price as manual sale. Higher rarities remain
in storage. The setting is saved in this browser's `gameData` localStorage;
cross-device account/Firestore syncing is not yet implemented in `auth.js`.
Changing it never liquidates existing inventory. Auto-sold catches still count
for the fishing history, XP, recent catches, species museum and quests.

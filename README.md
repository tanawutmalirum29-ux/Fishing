# Cast Club

Cast Club is a Thai-language fishing game with 13 regular fishing locations and the ticketed Forbidden Sea. Cast with the action button or Space. Once a fish bites, hold to reel in and release to ease the line. Landed fish go into storage and their records appear in the museum.

## Play locally

Run `npx wrangler@4.172.1 dev --local` and open `http://127.0.0.1:8787/` to play with a local shared leaderboard. The game uses HTML, CSS, JavaScript modules and Web Audio. The artwork, music and fonts are bundled. For offline practice, `python3 -m http.server 3000` serves the game at `http://localhost:3000/` with local scores only.

| Page | Address |
| --- | --- |
| Fishing dock | `index.html` |
| Tackle shop and fitting room | `index.html#shop` |
| Rod attachments | `index.html#shop/mod` |
| Potion shop | `index.html#shop/boost` |
| Bag and Six Waters expedition | `index.html#bag` |
| Fish storage and sales | `storage.html` |
| Species museum | `museum.html` |
| Rank seasons, missions, rewards and history | `index.html#tournament` |

The viewport and touch rules run inline before any stylesheet, module or asset loads. They suppress page pinch gestures, double-tap zoom, selection, image dragging and copy menus during play. If a browser restores an enlarged page, the gesture lock allows a return to normal scale. Browser and operating system accessibility settings can override these controls.

The bag uses two panels side by side where space permits. Narrow or short screens switch between potions and expedition rewards using tabs, with no vertical scroll. The dock scales labels to the available width and height. The fitting room, filters, sorting and graphics settings open illustrated card pickers. Tap an image or use the arrow keys and Enter. Escape returns to the previous dialog without changing the selection.

On short screens the dock keeps casting and reeling in view. The field guide, quests, and recent catches have their own buttons. The location picker, fish guide, shop (rods/lures), storage, museum, and tournament challenges/standings use local horizontal scrolling, with no scrollbar or page controls. The guide restores its search, rarity and scroll position when returning from fish details. All four consumable bait packs fit on one screen. Headers, navigation, filters and the document remain fixed. A bulk sale applies to all entries matching the current filter. The confirmation shows the quantity and price.

Each illustrated species has its own entry in `js/portraits.js`. The game shows text for species without a matching portrait. When adding art, verify the Thai catalog name and identifying features and register a separate file in `assets/fish/`. River, Sea, Deep Sea, Sky Realm, Lava, Candyland and Ancient Sea portraits use `<location>-<questIndex>-<git-blob-sha-prefix>.webp`; when artwork changes, remove the superseded path and register the new one so browser and CDN caches cannot serve the previous image.

Use the speaker to mute the game. The angler profile has independent music and habitat switches, master volume and motion settings. Tap or press a key to enable playback. Leaving the tab pauses audio and returning resumes the same musical phrase. The soundtrack in `assets/audio/harbor.mp3` loops from second 1 to 97 with one second of extra music on each side to avoid MP3 padding. Regenerate the track with `python3 scripts/compose-music.py` using NumPy, SciPy and ffmpeg.

First-time visitors choose Google sign-in or temporary guest play. Guests keep a local save and can connect later from the profile. [Cloudflare Google setup](docs/google-login.md) uses the Worker bindings `CLIENT_ID` and `CLIENT_SECRET`, with `/api/auth/callback` as the Google redirect path. A standalone static deployment can opt into [Firebase](docs/firebase.md).

## Guide and collection

Fish details and the profile fit one screen, with side-by-side sections on tablets and stacked sections on portrait phones. The guide shows odds for three rods together.

At the dock, **คู่มือปลา** shows the chance per new cast, before fighting the fish. The guide sums the same species/status intervals used for the draw, including equipped skins, bait, location buffs, potions and ticketed sea restrictions. Tiny nonzero rates display as <0.0001%. A check means discovered and a star means pinned. **ยังขาด** narrows the search to unseen species. Tap a fish to compare three rods or open the fitting room. Comparing costs nothing. The recommendation prefers an owned compatible rod, then the cheapest viable model.

Uncaught species appear as black silhouettes using the original transparent WebP. Open a silhouette to preview its first-catch reward. Landing it reveals the full portrait and credits [25–15,000 G by rarity](docs/economy.md#รางวัลจับปลาครั้งแรก) once per species, including automatic sales. The **NEW** ribbon stays on that discovery until the next successful catch. Heavier repeats can earn **สถิติใหม่**. Existing museum records keep their colour and receive no retroactive payment.

Tap the species count on the dock or in the museum to open progress by location. Completing a water unlocks its title, including on older saves. Tap an unlocked title to wear it or remove it. Titles and the single pin follow the save.

Use **วางแผนล่า** in a guide entry to compare rod and lure pairs for the next fresh cast. It shows the highest encounter chance, the best chance per unit of bait in regular waters, and the best compatible pair you own. If none of your pairs can reach the species, it quotes the smallest additional purchase. Open the fitting room to confirm a purchase or equipment change. A pinned target stays accessible on the dock even when the preview grid is hidden.

**วิธีตกปลา → สถานะปลา** compares six finishes on the same specimen. The banner and the portrait show the status rolled for a catch. Gold, emerald, diamond, crystal and rainbow use the original portrait as a mask. Low motion or the system reduced-motion setting keeps the colours and stops the glints. The museum tracks the highest status per species, even after automatic sales. For older saves the game recovers known statuses from stored fish, recent catches and the weight record. Sold specimens with no surviving record cannot be reconstructed.

## Island, aquarium and friends

Open **เกาะฉัน** on the dock. Upgrade the house, pier and garden for cosmetic changes. The aquarium can display up to six different discovered species without taking fish from storage. Feeding is free once per Bangkok day. Use **ร้านสกินตู้ปลา** in the tank or the tackle shop to preview backgrounds. Reef is free. Kelp, ruins and treasure cost 750, 4,500 and 25,000 G respectively. Buy once and switch between owned themes for free.

Claim daily gold in **รางวัล** before midnight Bangkok time. Consecutive days 7 and 30 unlock permanent moon and aurora themes. The calendar repeats after 30 days. Missing a day resets the streak and keeps unlocked themes. Collection and catch milestones use existing progress and pay once each. These rewards, island levels and aquarium choices travel with the save.

**เพื่อน** uses the ranking Worker. A Worker Google session has a separate account friend list across devices. Guests keep their original browser list. Before publishing a new account code, the owner can explicitly move the guest list, code and shared island to the account. The move removes the guest's association. Ranking stays device-specific. Friends see verified RP from the device that last published the island. Sharing is opt-in. Create a code, exchange it with a friend, then accept the invitation. Pending requests show names and avatars. Accepted friends can visit the last shared island and aquarium and compare server-verified season results. Tap **อัปเดตเกาะที่แชร์** to publish changes. Disabling sharing removes the code, shared snapshot, invitations and friendships, keeping local progress and scores. The Worker creates the `islands` and `friendships` tables in the existing ranking Durable Object. Offline play supports all local island features.

## ท่าเรือผจญภัย

เลือก **เกาะฉัน → ผจญภัย · ตีเบ็ด** หรือฝึกฟรีจาก **วิธีเล่น** บนท่าตกปลา

- **โรงตีเบ็ด** เปิดกล่องสมบัติที่ได้จากการจับปลาสำเร็จ (โอกาส 15%) แต่ละกล่องมีแร่ 1–3 ชิ้น เงิน 100–500 G และโอกาส 5% ได้สกินปะการัง รับแน่นอนเมื่อเปิดครบ 20 กล่อง ตีบวกคันที่สวมอยู่ได้ถึง +10 ขั้นที่ n ใช้แร่ n ชิ้นและเงิน 250 × n² G เพิ่มพลังดึง 2% ต่อขั้น
- **ออกเรือและเทศกาล** ซื้อเรือพายแล้วอัปเกรดเป็นเรือใบและเรือสำเภา เพื่อเปิดน่านน้ำลับสามแห่ง สงกรานต์ 10–17 เม.ย. ฮาโลวีน 25–31 ต.ค. และคริสต์มาส 20–26 ธ.ค. ทุกปีตามเวลาไทยเล่นได้โดยไม่ต้องมีเรือ ปลาพิเศษเก็บในสมุดแยก 6 ชนิด รับ 2 กล่องต่อการค้นพบครั้งแรก ออกเรือยังได้โบนัสวันละ 1 กล่องต่อระดับเรือ
- **ท้าบอส** ใช้ยอดจับจากพิพิธภัณฑ์ปลดล็อกบอสของทั้ง 14 แหล่งน้ำ รวมถึงห้วงสมุทรต้องห้าม ชนะครั้งแรกได้ 2 กล่องและเงินตามด่าน ท้าซ้ำได้ฟรี การฝึกและการต่อสู้นอกท่าไม่ใช้เหยื่อ ตั๋ว หรือโอกาส และไม่มีคะแนนอันดับ
- **สมุดหกสี** ครบ 6 สถานะต่อชนิดรับ 25,000 G และ 3 กล่องครั้งเดียว ย้อนเก็บสีที่ยังมีหลักฐานในเซฟเดิม สีของปลาที่ขายไปก่อนอัปเดตและไม่มีบันทึกเหลืออยู่จะกู้ย้อนหลังไม่ได้
- **จัดเกาะ** เลือกบ้าน ต้นไม้ สะพาน ดอกไม้ หรือโคมไฟ แล้วแตะบนภาพ หรือใช้ลูกศรและ Enter วางได้ 24 ชิ้น กดบันทึก จากนั้นอัปเดตเกาะที่แชร์หากต้องการให้เพื่อนเห็น **แต่งตัว** เปลี่ยนชุดและทรงผมก่อนเข้าห้อง

### ห้องตกปลากับเพื่อน

เลือก **เกาะฉัน → ห้องตกปลา** สร้างห้องแล้วส่งรหัส 8 ตัวให้เพื่อน เจ้าห้องเริ่มรอบได้เมื่อมี 2–8 คน ผู้ที่มีรหัสเข้าร่วมได้ก่อนเริ่มรอบเท่านั้น เห็นชื่อ ชุด ทุ่น สถานะตกปลา อีโมจิ และผลการจับในห้อง กดป้ายเวลาบนฉากเพื่อกลับไปดูตารางคะแนน หากหลุดให้เข้าด้วยรหัสเดิมจากเบราว์เซอร์เดิม

แข่งขัน 5 นาที เฉพาะการเหวี่ยงใหม่ในแหล่งน้ำปกติที่เริ่มและยืนยันผลสำเร็จในรอบ ได้ 10–40 แต้มตามความหายากและลด HP บอสตามแต้ม ในหน้าห้อง ทุก 15 วินาทีมีช่วงให้ดึงบอสพร้อมกัน 5 วินาที หากดึงอย่างน้อย 2 คนจะลด HP เพิ่มคนละ 10 โดยไม่เพิ่มคะแนนรายบุคคล กดรับรางวัลในห้องภายใน 1 ชั่วโมงหลังจบ ผู้มีคะแนนได้ 5 G ต่อแต้มและ 1 กล่อง อันดับหนึ่งรวมถึงผู้เสมอและทีมที่ชนะบอสได้เพิ่มอย่างละ 1 กล่อง

The Worker serves `POST /api/rank/room` and the same-origin WebSocket upgrade at `/api/rank/live` through the existing FishingRanks binding. No new secret, class migration or scheduled job is required. The first frame consumes a 30-second token. The round roster, timer, pulls and verified catches live in the ranking object. An expired round is inaccessible and removed on a later creation. The ranking server validates the selected forge level against 0–10 and replays the battle with that level. Equipment ownership, progression and reward receipts remain local like the existing shop. Static hosting supports the local adventures only.

## Weather and companions

The scene runs on Bangkok time. Day starts at 06:00 and night at 18:00. The forecast changes every 30 minutes across regular waters. Tap the weather beside the location to view four slots and the companion album. Rain, fog, storms and the full moon each have a different companion. A fresh cast during one of these conditions has a 1 in 8 chance of bringing that companion home with a successful catch. A retry keeps the roll. Clear skies and the Forbidden Sea have no companion roll. Choose any discovered companion to swim by the float. Companions have a separate collection and leave the 597 species, their odds, inventory and rank payouts unchanged. Low motion and the system reduced-motion preference stop the new animation.

## World Boss

Open **แข่งขัน → World Boss**. All players using the same Workers leaderboard fight one 600 HP boss per UTC hour. A server-verified regular catch deals 10, 15, 20, 25, 30, 35 or 40 damage from Common to Cosmic, capped by the remaining HP. A catch must be drawn and verified in the same round. Retries retain the original round, repeated receipts cannot deal damage twice and local practice never sends damage. The static site can display saved rewards but has no shared boss.

After a win the best contribution in any single won round unlocks permanent cosmetics. Use the boss panel to toggle the title at 1 damage, portrait ring at 50 and rod finish at 120. No combat bonus or currency is awarded. The server remembers absent contributors by the existing device ranking identity. Cosmetics sync with the save once the device next connects. The existing FishingRanks Durable Object creates the two tables on startup. No extra bindings or scheduler are needed.

## Fish Battle

Hold the action button or Space to pull. Release to reduce tension and let the fish swim back. Progress reaches 100% for a catch. The right side of the striped green band gives the fastest pull. Above 90% tension the line can break, and below 12% the fish can slip off. A red bar shows how much of the grace period has elapsed. Browse other screens while casting or waiting. A bite closes any open panel, returns to the dock and locks navigation until the catch or escape has been saved. During a fight you can hold anywhere on the game screen to reel. The ticketed sea's real-time expiry still applies.

The fish guide shows each species’ fighting style. Dashers give a brief warning before a surge. Power fish resist steadily and give longer openings when tired. A feint looks like a rest, but pulling hard during it increases the next surge. Cosmic bosses cycle through all three patterns and fight harder near shore. For a **Perfect Counter**, release during the warning, stay released through the surge and pull as soon as the fish rests. The extra progress has no direct effect on season scores.

The green band contracts when the fish strains or surges. It widens again as the fish rests. Both the meter and the simulation use the moving boundaries. A fish starts with 100 HP, shown beneath the float. Holding the button causes damage, especially while pulling against a surge or exceeding the green band. Damage increases above 60% of the rod’s weight limit. Releasing the line avoids damage. A flexible rod reduces damage and a stronger pull can finish the fight sooner.

At zero HP the tension meter freezes and the line cannot snap or go slack. Hold to land the fish in at most 0.8 seconds. Releasing pauses progress until the next pull. A dead fish sells for 50% of its normal value, including any money boost, in single, bulk and automatic sales. XP and catch records are unchanged. A paid retry keeps the remaining HP. Fish from older saves without HP retain full value.

Each rod includes a reel. The fitting room shows the four rod bonuses and total damage reduction. Power increases progress, flexibility reduces sudden pulls, strength extends the line's breaking grace period and reel efficiency improves both tension control and release. The Control lure expands the green range by six percentage points. The saved `barSpeed` field is retained for legacy receipt validation only.

Run `node scripts/test-battle.mjs` for input, gear and timing regressions. The seeded simulation samples the HUD every 100 ms across all species with standardised bamboo stats, independent of weight eligibility. The tier 1–7 targets are 3–5, 4–7, 6–10, 8–14, 12–20, 18–30 and 25–45 seconds of active fighting. The engine allows faster catches with good equipment and technique.

## Tackle and bait

The shop has 14 permanent rods, 15 permanent lures, 11 optional attachments plus the standard setup, four bait packs and four timed potions. The fitting room previews every combination on one responsive screen, quotes only missing equipment, and buys and equips the selected items in one locked save change. Owned equipment is free to equip again. A standard cast uses one bait when it starts. Hunter, Titan, Leviathan and Sovereign use 2, 3, 4 and 5 respectively. A retry uses five for the same escaped fish. A cast keeps its gear through reeling even if the player visits the shop. A retry requires a rod that supports that fish’s weight.

The guide groups fish from Common to Cosmic and orders each tier by maximum base weight, then minimum weight. This only changes presentation. This ordering preserves the draw order. The shop, fitting room and skin picker order rods by weight capacity, showing general rods first at equal limits. The lure list shows luck upgrades in ascending order, then specialist effects by price.

Each rod has one attachment slot with a free standard setup. Attachments are permanent, switchable and compatible with every rod. A special version replaces the regular version and can be bought directly. Rod, lure and matching set bonuses still apply. The shop purchase button adds an item to the collection. The fitting room can buy and equip a complete selection in one action.

| Effect | Regular | Special |
| --- | --- | --- |
| Reduce damage remaining after rod flexibility | สายถนอมปลา · 30% · 2,500 G | สายไข่มุก · 34% · 150,000 G |
| Widen the green band | ไกด์นำสาย · 5 percentage points · 4,500 G | ไกด์ดวงดาว · 6 points · 450,000 G |
| Increase pulling power | รอกกำลัง · +10% · 8,500 G | รอกมังกรเพลิง · +12% · 850,000 G |
| Extend the Perfect Counter window | นาฬิกาคลื่น · +0.08 s · 12,000 G | นาฬิกาดารา · +0.10 s · 225,000 G |

Three independent attachments offer additional choices in that same slot.

| Attachment | Effect | Price |
| --- | --- | --- |
| เกราะหอยคราม | +12% line strength | 24,000 G |
| ขนนกวารี | +5% flexibility | 55,000 G |
| ลูกปืนสุริยัน | +6% reel speed | 95,000 G |

Run `node scripts/simulate-attachments.mjs` to compare all 12 options with the same 3,744 fish and movement seeds per option. Six loadouts visit each of 13 waters, with decisions every 120–480 ms. The report includes fight time per cast, HP among landed fish and gross sales per cast. Times exclude casting, waiting and the interval between attempts. Gear prices and bait costs are excluded.

New and existing accounts receive the bamboo rod, wooden float and 10 bait once. The automatic refill limit starts at 10 and increases by two per level. Below it, one bait returns every five minutes at level 1, decreasing by approximately 7–8 seconds per level to a minimum of 90 seconds at level 30. Offline refills use the interval saved with the timer. Legacy five-minute timers settle elapsed time at the old rate before converting the remaining fraction to the current level's interval; level-ups also preserve that fraction. The shop displays actual bait stock / automatic refill limit (for example, 44/32), including when players buy and keep bait above the refill limit. With zero bait and less than 1,000 G for the smallest pack, the shop can give one emergency bait every five minutes.

Normal fish weigh exactly their catalogue range, rounded to 0.01 kg. The special multipliers are gold ×1.4, emerald ×2, diamond ×2.8, crystal ×3.8 and rainbow ×5. Rod ranges scale with them to preserve eligibility and draw odds. The maximum catch is 33,330 kg. Specialist minimums are 20, 100, 300 and 600 kg. Their relative mythical, secret and cosmic draw weights remain 0.7, 0.025 and 0.005. The four late-game general rods still have +100/+250/+500/+1000% luck on relative tier weights.

New draws carry `weightVersion: 2` through retries, sales and restores. Earlier catches keep their original weights, prices and records. The new XP curve tapers above 400 kg. Purchased gear stays owned. See the [Thai balance report](docs/economy.md) for prices, net earnings, assumptions and upgrade paths. Run `node scripts/analyze-economy.mjs` to reproduce the comparison.

Use `rarityLabel(tier, optionalLabel)` from `js/art.js` for every visible
rarity badge, including new views for fish, rods, skins and profile frames.
The seven tiers share the same pixel-art ribbon, stepped ends and brass
bindings inspired by the rods. Each has a distinct 12×12 symbol and a Thai
text label. Keep plain text for screen readers and native option values.
Rod tiers follow purchase progression and have no effect on gear stats.

| Tier | Rods |
| --- | --- |
| Common | Bamboo, Jade |
| Rare | Fiber, Carbon |
| Epic | Phoenix, Titanium |
| Legendary | Dragon, Hunter |
| Mythical | Abyss, Titan |
| Secret | Celestial, Leviathan |
| Cosmic | Cosmic, Sovereign |

An equipped skin supplies the artwork and season tint. Its banner uses the
skin's own reward tier. The three limited Poseidon skins carry the **สกินพิเศษ** label.

### Dock quests

Open **ภารกิจของฉัน** at the dock. Scroll within the list to see all eight
quests. The coin and blue star show the gold and XP paid automatically when
a goal is met. Only completed slots refill. A full reroll has a five-minute
cooldown and replaces all eight goals.

The splash bobber counts any fish. Location cards show the actual water
and **ไปตก** takes you there. A crest marks a rarity and a material icon
marks a status. Any species meeting that condition counts. Only named
quests use fish portraits. A silhouette with a question mark means the
species has yet to be discovered. **ดูปลา** opens its guide entry and
closing the entry returns to the same part of the quest list.

Each new set includes a short goal of 3–6 catches, two location goals,
one rarity, one special status and three named species. Six tasks can be
pursued at the current regular water and two encourage visiting another one.
The generator considers the equipped rod and lure, excluding timed potions
and ticket-only waters. For a goal with target N it uses the lower chance
p with and without the active location buff. N/p is capped at 60 expected
landed catches at the target water. Actual catches can vary with luck.

The payout is fixed at deal time. Each expected catch (rounded up) pays
15 G and 2 XP at levels 1–5. Every five levels adds 5 G and 1 XP per unit
up to 45 G and 8 XP at level 31. Started legacy goals for active species
keep their progress and original payout. The game replaces unstarted legacy
tasks and retired species without using the manual reroll.

Run `node scripts/test-catalog.mjs` to check old saves, payouts and quest
eligibility across 10,920 water, gear and buff combinations.

### Bag and timed potions

Buying a bottle adds one item to the bag. Open `#bag` and use it to start a five-minute timer. Using another bottle of the same kind adds five minutes to the remaining time and keeps the same strength. Different types work together. The bag and dock show the time left. Timers use the device clock and continue across reloads, inactive tabs and time away from the game.

| Potion | Price | Effect on new casts |
| --- | ---: | --- |
| Money | 1,000 G | +25% sale value, including manual, batch and automatic sales |
| XP | 1,250 G | +50% catch XP rounded up. Quest XP stays unchanged. |
| Weight | 1,750 G | Keep the heavier of two rolls, or the heaviest of three with Giant. Natural ranges and rod limits still apply. |
| Luck | 2,500 G | Add 60 percentage points to the gear luck stat. In the Forbidden Sea this affects special status odds while the tier split stays fixed. |

Each fresh cast stores the active effects with its fish. They last through the fight, retries, a resumed Forbidden Sea fight and later sales. Using a bottle after casting only affects future fish. Per-item counts, expiry timestamps in milliseconds and claimed expedition goals live under `gameData.bag`. Old saves get an empty bag. Additional material IDs can be stored separately from the fish collection.

### Six Waters and gear sets

Tap a species in the bag to see its habitat and travel there. The museum tracks discoveries even on auto-sale. Claim one Money and one XP bottle for the first target, two Weight and two Luck bottles for three distinct targets, and 125,000 G for all six. Each milestone pays once.

The fitting room can preview matching pairs before purchase. Jade (3,500 G) with Dragonfly (1,200 G) widens the green zone by four percentage points on top of the lure’s 0.16-second counter bonus. Fire Shrimp (3,500 G) triples the draw weight of the expedition fish at its home water. Pairing it with Phoenix (125,000 G) raises that factor to five. Fiber with Silver adds two percentage points to the green zone. Titanium with Control adds 0.10 seconds to the counter window.

Run `node scripts/test-bag.mjs` to check purchases, stacking, simultaneous use from two documents, expiration, delayed sales, gear effects, expedition rewards and saved fights.

### Location buffs and live odds

The first 15 minutes of every UTC half-hour slot are boosted; the next 15 minutes are a break. The integer Unix slot selects the location by modulo the current catalog length and a deterministic 32-bit hash selects level 1/2/3 with nominal weights 90%/9.9%/0.1%. The round never restarts at midnight. All clients on the same catalog version and correct clocks agree. Adding locations changes the modulo rotation at deployment; coordinate catalog releases if continuity across versions matters. Client time and future buffs are predictable/manipulable, not server-authoritative.

The shared fishing pool multiplies the existing per-species rarity weight (including legacy count rescaling) by (1 + (rod luck + lure luck + potion luck)/100 * tier/6), the applicable rod rarity-focus and specialist lure factors, status weight and the eligible natural weight mass. The normalized pool is used by the draw and fitting room. Giant takes the greater of two conditional weight draws. Each successive buff uses nondecreasing likelihood ratios by rarity, so higher tiers cannot lower any upper-tail rarity probability for an eligible loadout. Base rarity weights and specialist lure bonuses are unchanged. Rod luck, bait costs and weight limits follow the rules above. Secret/Cosmic boost weights have been moderated to address near-certain high-rarity combinations; level 3 still excludes common fish.

A paid cast persists its original result, equipment, luck and buff slot in a document-scoped receipt. Escape permits one paid retry at a time, retaining the specimen; landing consumes the active receipt before another call can settle it. Reopening the page abandons the old attempt (as before); guest progress is local. Web Locks or an IndexedDB write transaction serialize same-origin save mutations when available. On a browser lacking both, cross-tab concurrency is not guaranteed. Quest and tournament keys remain separate localStorage records; this is not a crash-atomic server transaction. The fitting room shows odds for the next cast, not a reroll of an active specimen.

Run `node scripts/test-tackle.mjs` to validate all 13 × 14 × 15 × 4 = 10,920 loadouts, upper-tail probabilities, countdown boundaries and receipts. `node scripts/simulate-buffs.mjs` compares the old/new buff weights, with seeded landed-catch samples, across every gear/map combination. The simulation assumes every cast lands, excludes gifts and quest rewards, and uses the existing 100 G unit bait cost times the rod’s consumption. Actual success rates, device performance and long-term economy require playtesting.

### Economy sample

Run `node scripts/simulate-tackle.mjs` for a seeded simulation of 2,730,000 landed fish across every rod, lure and location. Use `--all` for all gear pairs. This sample visits the 13 locations equally, lands every cast, sells the catch and pays 100 G per bait (1–5 per cast). Gifts, retries, buffs and quest rewards are excluded.

Run `node scripts/simulate-potions.mjs` to compare five-minute sessions with ten gear pairs across the 13 regular waters. Each scenario runs 64 sessions per water with seeded draws, live combat and fish health rules, standard attachments, the normal cast animation, mean bite delay, a two-second gap between casts, 15% extra misses and paid bait. The model excludes gifts, refills, retries, location buffs and quests. These are simulated averages in G after bait and potion costs.

| Gear | No potions | Money only | All four |
| --- | ---: | ---: | ---: |
| Bamboo + Wood | 4,220 | 5,227 | 1,496 |
| Jade + Dragonfly | 5,964 | 7,430 | 4,187 |
| Titanium + Control | 20,440 | 25,524 | 26,886 |
| Sovereign + Giant | 222,927 | 280,081 | 279,800 |

A Money bottle recovers its price at 4,000 G of base sales from affected casts. Its average net gain in this model is 24–26% across the ten pairs. An early player focusing on gold earns more by buying Money alone. Stacking all four costs 6,500 G and trades some early gold for XP and collection progress. Short sessions and frequent escapes can leave a bottle below break-even.

The second table in the simulation isolates each other potion. Bamboo and Wood earn about 1,273 extra catch XP from a single XP bottle. A Weight bottle raises average catch weight by about 11% on Bamboo and 3% on Sovereign with Giant. For Titanium and Control, Luck moves the share of Epic or better catches from 19.42% to 21.97%. With this pair Weight roughly breaks even and Luck gains about 1,084 G. Earlier players can try both via the expedition rewards.

## Player profile

Tap the top-right portrait, choose **แก้ไข**, enter a display name of 1–20 characters and select a portrait. Press **บันทึกโปรไฟล์** to update the header and the public name and portrait on the seasonal leaderboard. This profile is stored in the local game save. It leaves the sign-in account and player ID unchanged.

Choose **กรอบโปรไฟล์** in the editor to preview a frame on your chosen portrait.
Select **ไม่ใส่กรอบ** to remove it. Common is free. Rare, Epic, Legendary,
Mythical, Secret and Cosmic unlock at 5, 15, 40, 100, 200 and 400 distinct
museum species respectively, including existing entries and fish already sold.
Frame art is drawn behind the circular portrait. Saving updates the header,
leaderboard and player card. Only the selected frame ID is shared.

The angler, sailor cat, penguin and diver are available immediately. Tap a locked portrait to see the requirement. Finishing a dock quest since this update unlocks the octopus, claiming the first Six Waters reward unlocks the turtle, and collecting ten species unlocks the otter. Season payouts unlock the captain from Bronze, the koi from Gold and the sea king at Poseidon. Existing collection records and season receipts count. Portraits are cosmetic.

## Rank seasons and the Forbidden Sea

The seasonal screen is playable in Guest mode with four tabs: standings, missions,
rewards and history. Each season lasts 14 days from **11 December 2026 at 00:00 UTC**
(07:00 in Thailand). Regular catches earn RP from rarity plus status, including
automatically sold catches. Six season missions add a total of 1,200 RP once per
season. Selling an existing fish, retrying a settled receipt, or fishing in the
Forbidden Sea does not grant additional RP.

| Rank | Minimum RP | Season reward |
| --- | ---: | --- |
| Bronze | 0 | 5,000 G + 25 bait |
| Silver | 300 | 10,000 G + 50 bait |
| Gold | 800 | 25,000 G + 100 bait |
| Platinum | 1,500 | 50,000 G + 200 bait |
| Diamond | 2,500 | 100,000 G + 350 bait + Rare skin |
| Master | 3,500 | 200,000 G + 500 bait + Epic skin |
| Grandmaster | 5,000 | 350,000 G + 750 bait + Legendary skin |
| Poseidon, places 21–100 | 6,000 and Top 100 | 500,000 G + 1,000 bait + Mythical skin + 1 ticket |
| Poseidon, places 6–20 | 6,000 and Top 20 | 750,000 G + 1,500 bait + Secret skin + 2 tickets |
| Poseidon, places 1–5 | 6,000 and Top 5 | 1,000,000 G + 2,000 bait + Cosmic skin + 3 tickets |

Bronze, Silver, Gold, Platinum and Diamond use **1–3 normal gold stars**
based on RP between each rank's existing minimum and the next rank.
Master and Grandmaster use **1–5 gold stars**. Master milestones are
3,500 / 3,800 / 4,100 / 4,400 / 4,700 RP, and Grandmaster milestones are
5,000 / 5,200 / 5,400 / 5,600 / 5,800 RP. Only Poseidon uses the
**rainbow winged-star** sprite from this owner's ZombiesVsTowers game.
Poseidon requires 6,000 RP and a Top 100 placement. Positions 21–100
earn one rainbow star, 6–20 earn two and 1–5 earn three.

The rewards tab highlights the player's rank and keeps all eight crests
and names on one screen. Wider cards also show reward icons and amounts.
Select a rank to see its star requirements, payouts, compatible rods and
portrait unlocks in a scrollable dialog. Closing the dialog leaves the
eight cards in place. History uses the same reward artwork.

Landing the first verified regular catch enters a guest in the online season.
The board displays the top 100 plus the guest's own row if below 100. Equal RP
favors whoever reached that score first. The board refreshes every 15 seconds
while visible. There are no generated rivals. The guest key in `club.rank.guest`
belongs to this browser and origin. Clearing site data loses access to that entry.
A guest without a name receives an alias.

Tap any row or portrait to view that player's name, rank, stars, RP,
placement, season catch count and number of completed season missions.
The public card also shows the heaviest catch from the owner's save
(species, status and weight, including sold fish) and their current rod and
skin. These display fields sync separately from scoring. Older rows show
available counters until the owner syncs. The server checks the catalog
and keeps the heavier of the shared record and its verified catches.
Inventory, cast receipts and guest identifiers stay out of public rows.

The Worker issues each fish and checks the timed pull and release sequence using
the same fixed-step battle simulation before calculating RP and mission bonuses.
One active ranked cast per guest is supported. Submitting its result again returns
the original receipt. A failed connection queues the result for retry for the
lifetime of the cast ticket (one hour). Catches made without a server ticket
and earlier local scores stay off the shared board. Gear ownership and potions
still live in the local save. The server checks catalog IDs and uses catalog stats,
so possession of items and uniqueness of a guest across browsers remain unverified.

Only the final eligible reward bracket is paid. The server returns closed seasonal
placements on the next sync. The local save lock and receipt history keep the
currency, bait, tickets and skins from being granted twice. Inactive seasons
pay nothing. Run `node scripts/test-online.mjs` on Node 22.13+ for the SQLite
standings, replay, tie, retry and payout tests.

Open the rod skin room from the bag or tournament. Each season fits on
one screen with a rod preview, up to six skins, luck bonuses, removal and
pearl exchange. Use the arrows for older seasons. Choose a compatible rod
to edit its skin without switching the rod in use at the dock.

The six rod skins add 2/4/6/8/10/12 percentage points of rod luck for
Rare/Epic/Legendary/Mythical/Secret/Cosmic respectively. **Each skin is bound
to one specific rod model:** Rare → Fiber, Epic → Titanium, Legendary → Dragon,
Mythical → Abyss, Secret → Celestial and Cosmic → Cosmic. No other rod can
equip that skin. Legacy guest skins without a rod ID migrate to their intended
rod model, while incompatible equipped mappings are discarded without losing
skin ownership. Compatible skins survive reload and show on the fishing scene
and fitting room. They do not change rod weight limits or bait cost. Themes
rotate by season. A duplicate skin from the same season converts to one shard;
three shards can be exchanged once for the decorative pearl beside the player's name.

The Forbidden Sea costs **3 accumulated tickets** per round and grants **10 attempts
within 24 hours**. Every new cast or retry consumes one attempt and no consumable bait.
Re-entering or reloading an open round does not charge another ticket, and an active
cast resumes the same fish, equipment and receipt, including the tenth cast at zero
remaining attempts. Expired or already settled receipts cannot land another fish.
An eligible loadout must support some weight in every available rarity tier; the
Fiber rod is one eligible starting option. The fixed rarity probabilities are
Epic 75%, Legendary 20%, Mythical 4%, Secret 0.9% and Cosmic 0.1%. Regular location
buffs do not apply; equipment affects the eligible specimens/statuses within each
tier. The fitting room includes a separate Forbidden Sea preview with the same odds.
The six exclusive fish count toward storage, sales, XP and museum discovery, but
they do not advance seasonal RP or its missions.

All season scene art, six fish portraits and six rod skin images are included in
the static build. `assets/season/rank-badges.png` is a transparent 4×2 sprite sheet
restored from the supplied badge reference using the built-in image generation tool.
Its eight cells are Bronze, Silver, Gold, Platinum, Diamond, Master, Grandmaster and
Poseidon. The extraction prompt preserves those eight designs and their order,
removes the surrounding screenshot and text, and centers each badge on transparency.

Run `node scripts/test-season.mjs` for seasonal settlement, missions, skin ownership,
tickets, concurrent saves and resumable receipt regressions. `tests/test_season.py`
exercises these features through the browser; GitHub Actions runs it in Chromium,
Firefox and WebKit along with all four season tabs at compact/mobile/tablet sizes.

## One-time gift from Cloudflare

In the fishing Worker, open **Settings → Variables and Secrets**. Set
`THE_ADMIN` to `true` to distribute the gift to every visiting player.
Set it to `false` or remove it to stop distribution. Publish the variable
change. The repository preserves dashboard variables with `keep_vars`.

The game checks the uncached `/api/gift` endpoint on launch, when coming
online or returning to the tab, and once per minute during play. It saves
the receipt and rewards together once per local save. Turning the switch
off preserves ownership. Turning it on again does not refill spent items.

Each recipient owns every current rod, lure, attachment and portrait,
all seven frames, the six current season skins and the pearl badge. The gift adds one of
each bait pack (11,110 bait), 1,000 of each potion, three tickets and any
unclaimed Six Waters prizes. It preserves equipped gear, catch records,
missions, RP and rank history. Clearing browser storage clears the local
save including the receipt.

Existing saves with `adminGift.received === true` can use all seven frames
as soon as the updated game loads. The frame check reads the saved receipt
even when the gift switch is off. It never claims the bundle again or
changes the selected portrait, equipped frame or potion count.

## Save data

**เกาะฉัน → ผจญภัย · ตีเบ็ด → สำรองเซฟ** creates one confirmed restore point per player ID in this browser's IndexedDB. Restoring replaces local progress and reloads, subject to the same in-flight checks as cloud restore. Clearing site data also clears local backups.

When Web Locks and IndexedDB are available, a serialized save of at least 1,800,000 characters or a localStorage quota error moves the inventory into alternating IndexedDB slots. The new slot commits before the matching reference in `gameData` changes. Cloud snapshots and restore points include the full inventory. If the active slot cannot be read at startup, the game checks for a matching restore point and asks before using it. Without a confirmed recovery it stops writes and offers a retry. Small saves continue to use the inline format. Update all open tabs before using an oversized save.

Guest progress is local to this browser and origin. [Google sign-in](docs/google-login.md) stores revision-checked saves in a private Durable Object per player. Conflicting versions require a choice before replacing a save. Signing out leaves local progress in place. Online ranking credentials and pending submissions remain device-specific. Cloudflare Pages redirects previous Thai HTML paths to English page addresses using `_redirects`.

Large cloud snapshots (64 KiB or more) use gzip and base64 with the prefix `cc-gzip-1:` when the browser supports both compression and decompression and the resulting payload is smaller. The limit applies to the stored UTF-8 payload. The profile displays the payload size and warns at 80% of 900,000 bytes. Local browser storage still has a separate quota. Uncompressed saves remain readable. Loading a compressed save requires a browser with DecompressionStream. A failed read leaves local progress intact.

## Tests

Run `node scripts/test-expeditions.mjs` for guardian payouts, upgrades, calendar boundaries, account migration, multiplayer and sale protections. With a local Wrangler instance on port 8787, run `python3 tests/live_room.py` for two real browser sessions. Set `FULL_MATCH=1` to wait for the five-minute reward and duplicate-claim check.

Run `node scripts/test-waters.mjs` for guide probabilities, weather, titles, retries and cloud compression. Run `node scripts/test-island.mjs` for hunt plans, check-ins, cosmetic ownership and reward receipts. `node scripts/test-online.mjs` covers friend permissions and season scores as well as replay-verified shared raids, late submissions and rollover.

GitHub Actions validates the static build and starts browser tests for pull requests and pushes to `main`. The Chromium suite exercises casts, retries, sales, saved games, sound and tournament progress. Layout checks run in Chromium, Firefox and WebKit across 30 viewport sizes, including rotated phones, small tablets and ultrawide displays.

```sh
python3 -m pip install "playwright==1.56.0"
python3 -m playwright install chromium
python3 -m unittest discover -s tests -v
```

Set `CHROMIUM_EXECUTABLE` to use a system Chromium binary. To run the layout suite in another installed Playwright browser, set `BROWSER_ENGINE=firefox` or `BROWSER_ENGINE=webkit` and run `python3 -m unittest discover -s tests -p test_viewports.py -v`. The workflow can also be started from the Actions tab.

## Deploy offline practice to Cloudflare Pages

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


## Deploy shared rankings with Cloudflare Workers

Deploy the repository root with `npx wrangler deploy`. The `rank-v1` migration in
`wrangler.jsonc` creates the SQLite-backed `FishingRanks` Durable Object and binds
it as `RANKS`. The Worker handles `/api/rank/*` and serves the game from `dist/`.
A static Pages upload only supports local play. Run `node scripts/test-worker-routes.mjs`
against local Wrangler to check the API, MIME types, music and artwork.

### Preview branches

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

The regular catalog has **591 distinct fish across 13 locations**. Each location has 45 base species (10 Common, 10 Rare, 10 Epic, 6 Legendary, 4 Mythical, 3 Secret, 2 Cosmic). River, Sea, Lava, Deep Sea, Frost Lake and Dream Grove each have one additional expedition species.
The Forbidden Sea adds **six exclusive fish**, bringing the museum catalog and
one-to-one WebP portrait coverage to **597 species**. Its ticketed pool is excluded
from the regular location buff rotation and normal species quest catalog.
The old name/rarity-based fallback art was removed by PR #1; do not
reintroduce it to disguise missing artwork. The trim retires 296 unillustrated species, adds eight distinct variants using existing same-location/tier weight ranges, and preserves the previous aggregate rarity probabilities. Retired and unknown fish are permanently removed from saved inventory, museum, recent catches and pending receipts. A versioned migration resets aggregate catch count, total weight and heaviest catch once for every pre-migration save (old sold catches cannot be separated accurately); valid species records, player XP, money, tackle and other account progress remain. New catches accumulate normally across reloads. Saved species quests that can no longer be completed are replaced individually, obsolete quest archives are deleted, and started quests for active species retain their IDs and progress. See
`docs/fish-art-coverage.csv` for all species and their exact art status.

Run `node scripts/audit-fish-art.mjs --check-report` to verify that
each asset belongs to exactly one fish, no binary art files are duplicated,
and all 13 location catalogs are covered. After adding legitimate new
art, register it in `js/portraits.js` and regenerate the report with
`node scripts/audit-fish-art.mjs --write-report`.

## Single-page navigation (no reload between screens)

All six Cast Club screens are embedded in `index.html` and routed in the browser with
`#game`, `#shop`, `#bag`, `#storage`, `#museum`, and `#tournament`. The shared top bar,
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

The old 17,765-entry quest generator lives in `scripts/legacy-quests.mjs`
as a migration test fixture. The game generates just the needed slots.
Artwork and fonts have a one-hour browser cache. HTML and scripts revalidate
on every visit.

The tab icon is the Cast Club bobber in standard ICO/32-pixel PNG formats with
an Apple touch icon; all are included in the Workers/Pages `dist/` build.

## Stable fishing view and automatic sale

The tension meter and retry button occupy the same permanent slot in the fishing
console. The scene image and rod canvas do not resize when moving between
ready, casting, waiting, reeling, caught and escaped phases, including iPad
Safari and small landscape viewports. Touch taps do not retain an orange
outline; hardware keyboard navigation keeps an accessible green focus ring.

Storage includes **ขายอัตโนมัติ** (automatic sale). It is disabled by default
for all existing and new saves. Turn it on and choose the **maximum rarity**
to sell: any *new* catch from Common through the selected level (inclusive)
is sold immediately at the same price as manual sale unless protected by an enabled exception. Special finishes, first discoveries and new weight records have independent protection switches. Protected catches are locked. Use the padlock on an individual storage card to toggle its lock. A locked specimen is excluded from all sales, including an offer already open in a second tab. Higher rarities remain
in storage. The setting is saved in `gameData` and included in optional cloud backups.
Changing it never liquidates existing inventory. Auto-sold catches still count
for the fishing history, XP, recent catches, species museum and quests.

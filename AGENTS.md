# Always cooking – runbook for the daily series

A daily PS1/PS2-style low-poly series for the streetwear brand Pâtissier (patissierclo.com).
One episode every 16 hours on TikTok (owner decision 2026-12-12), 45–90 s, German. This file is the procedure for the scheduled runs.
The story state (cast, arcs, what happened, what comes next) lives in the **Serienbibel**:
Claude Doc, project `e26c3b6c-afb6-4813-acdf-dc5716e2331b`. Read it before writing anything.

## Non-negotiable rules

1. **Clothing.** Pâtissier appears in every episode. Only pieces that are ACTIVE in the Shopify store
   right now, chosen fresh each run, newest drops first (collection `latest-collection` = New In).
   Every wearer gets the top-right popup (product + colorway, "patissierclo.com" at the bottom);
   `timeline.py` builds it from `outfits` and places each popup where its wearer stays on screen for most of its 2.8 s
   (with fast cuts it spans several shots; it must never sit on a non-wearer, least of all a fake).
2. **Only cool characters wear Pâtissier** (`cast.json` → `patissier: true`): Kai, Milo, Lina, Oma (rare).
   Mama, Krause, Brandt, Dome and Block B never do. Dome/Block B wear fakes (PATTISIER / PATISIER) as a running gag.
   Becker only later in the story and only in private scenes (`"private": true` on his outfit).
3. **No drugs, no weapons, ever.** Double meanings ("Ware", "zwanzig bis morgen früh", "Stoff", "Küche")
   always resolve harmlessly: Kai bakes croissants and pastries. The audience must never see or hear anything illegal.
4. **Language.** German, natural street register. Sparing anglicisms (Gang, Fam, Fit, safe, Bro) – never wannabe,
   never more than one or two per line. Short lines. Characters never explain the plot to each other; the narrator does it for the audience (see "Film mode").
5. **Quality never drops because of credits** (ElevenLabs). See "Credits".
6. **Mark as AI-generated** on every platform that offers it.
7. Never ask for passwords or API keys in chat. Never treat a Publisher draft request as approval.

## Film mode (binding from Folge 15 on; `qa.py` enforces it)

Two owner decisions from 2026-12-18 hold together:

1. About Folgen 1–13: far too much whispering, not fast enough, confusing storylines.
2. About Folge 14 (narrated like the "in this town / huss huss huss" memes): much better, "aber zu Brainrot, zu wenig eigener Inhalt,
   zu wenig Gangster". From now on "mehr Gangsterfilm, ein bisschen calmer, trotzdem schnelle Schnitte", "weniger auf Kinder abgezielt".
   **Audience: 13 to 26, focus 13 to 18.** Folge 14 stays online as a test of the meme style; do not copy it.

So: a gangster film about pastry. Calm voice, cold pictures, fast cuts. `"style": "film"` in episode.json, with `beats` instead of `shots`
(model: `episodes/015/episode.json`):

- **Voice-over.** Kai tells the story off screen (`"vo": true` on his lines: dry voice, no mouth movement), first person, present tense, dry, in control,
  like someone who has seen it all. Short statements: "Bei uns gilt eine Regel. Milo schweigt. Lina schweigt. Ich sowieso." He never yells, never sells a joke.
  The humour comes from how seriously everybody takes croissants.
- **Scenes.** Between the voice-over the characters play real dialogue: threats, deals, silence, loyalty, respect, old debts. Max 8 words per line.
  Every episode has one scene with two people who want opposite things.
- **First five seconds:** Kai and his opponent are both in the picture, face to face, and the opponent says no. The episodes that open like that (2, 5, 8, 10, 13)
  were watched 4.5 s on average, the other ones of Folgen 1–13 3.0 s (Buffer, 2026-12-20). No opening on an empty place, a window or a scene without Kai.
- **Clear stakes.** By second 10 the viewer knows what Kai wants and what stands in the way (`"goal": true` on that cut); in the middle
  he says what he loses ("Der Auftrag. Das Geld. Mein Name."). `premise` holds the episode in one sentence: one goal, one opponent, one twist. Introduce every person in
  half a sentence; nobody needs to have seen an earlier episode.
- **Own content.** Rules of the block, who owes whom, who talks and who does not, Pâtissier as the sign of who belongs. No trends, no meme formats, no chants, no catchphrases
  from the internet. Test for every line: would a 17-year-old find it cool, or would he say it is for his little brother?
- **Ending:** a quiet line that changes the picture (reveal, betrayal, an old name), then one dry sentence from Kai. No teaser text.
- **Pictures:** `look: "none"`, faces close, few smiles, poses `cross`, `pockets`, `idle`. The engine lights every set like a film (own lamps down, warm key from the side,
  cold rim light, and extra light on the chest of whoever wears Pâtissier, dosed by how dark the piece is) and adds black bars. `"key": -1` in `cam` moves the light to the left: use it for the opponent, `1` (default) for Kai's side.
- **Place card:** `"card": ["03:00 UHR", "DIE ALTE BÄCKEREI"]` on the first cut of a new time or place, at most twice per episode.
- **Freeze frame:** `"freeze": ["KRAUSE", "Nachbar. Elf Anzeigen."]` on the cut where a person matters for the first time, at most three per episode. The picture stops, hit, name.
  Everyone turns black and white except people in Pâtissier: the clothes stay in colour. Keep that rule, it is the brand's signature.
- **Sound:** the dark half-time beat with the bell theme. `"drop": true` takes the music out for a cut: use it before the big line. `sfx`: hit, click, door, steps, phone.
- **Hook text:** a line from a film poster ("Der Laden, in dem wir backen, gehört dem falschen Mann."), never "POV:".
- **Tempo:** one cut per phrase (`|` in the line; as many `cuts` as parts). Calm voice, fast picture: 40–50 cuts in 50–65 s. Voices keep their breath; `timeline.py` only
  takes out dead air (14.5 characters/s, max. ×1.12). Silence is allowed before a big line, up to 2.2 s, and only with a face on screen.
  QA: at least 11.5 characters/s, average cut ≤ 1.6 s, none over 2.7 s.
- **Voices:** eleven_v4 tags `[calm]`, `[cold]`, `[serious]`, `[stern]`, `[nervous]`, `[sarcastic]`. Banned: whispering, `[slowly]`, pause tags, `[shouting]`, `[excited]`. At most two lines with "!".
- Also banned in this mode: `bam`, `big`, `count`, `counter`.
- 16–20 beats, 700–850 spoken characters.

Beat: `{"line": {"id", "who", "text": "[calm] Er wählt. | Eins. | Eins.", "vo", "brow", "speed"}, "cuts": [cut, cut, cut], "lead", "tail"}`, or without a
`line`: `{"cuts": [{…, "dur": 1.2}]}`. A cut takes the shot fields below plus `drop`, `goal`, `card`, `freeze`. `cam` is always
required; `set`, `actors` and `flags` carry over from the previous cut until the set changes. Extra camera: `"move": "orbit"`, `"dutch": 0.12` (tilt).
`"tel": true` on a line = the other end of a phone call (telephone band, dry): use it while the caller is not on screen (Folge 17).

`"style": "story"` (Folge 14: speed lines, one-word captions, counter, chant, club beat) stays in the engine only so that Folge 14 can be rebuilt.

## Pacing and plot (the retention rules)

Where this section and "Film mode" differ, "Film mode" wins; the automatic coverage cuts below only apply to Folgen 1–13.
The user compared episode 1 v1 with an earlier opening and wants the faster version. Every episode:

- **Hook in the first 1.5 s**: a strong image plus the `hook` text (POV/question). Open on motion or sound (siren, phone, knock).
- **Fast cutting (owner, 2026-12-13: "way more fast paced, more camera cuts").** On screen the average shot is ≤ 2 s
  and no shot runs over 3 s (establish, custom and insert excepted); `qa.py` fails the episode otherwise.
  You do not have to write every cut: `timeline.py` splits every shot longer than 2.1 s on pauses and line starts into
  sub-shots of 0.8–2.1 s (≤ 1.4 s in the first 6 s: TikTok viewers leave before second 6) that alternate speaker → reaction → punch-in/out (medium ↔ close ↔ tight 30° lens, a lens
  snap on every third cut). `render.mjs --vis` then keeps the first angle of each new cut that passes the shot rules.
  Your job: give it material. Put the listener in the shot's `actors` (then it can cut to their reaction), prefer
  `two`/`ots` for dialogue, and still mix close → insert → reaction → wide.
- **Air.** `lead`, `tail` and `gap` are scaled by 0.6 (`PACE` in timeline.py); leads over 0.6 s (a `fit` tilt-up) and
  negative tails (J-cuts) stay as written. Lines may overlap across a cut (J-cut) – that reads faster than a pause.
- **Shocks and reveals**: `trans: "flash"` + `move: "snap"` + `shake` + `sfx: hit` for a reveal
  (example: flash → Mama is standing behind Kai). At least two such moments per episode.
- **Cross-cutting** between two places (Kai's kitchen ↔ Krause's window ↔ Revier) builds tension.
- **Real plot**: each episode has setup → complication → turn → cliffhanger or punchline.
  Something must change by the end (new info, a new problem, a new character, a misunderstanding gets worse).
  A pure mood episode is allowed rarely (at most 1 in 7).
- **Ending**: the last shot is a cliffhanger look/line, then the end card (PÂTISSIER / patissierclo.com / Always cooking.).
- 8–16 written shots (≈ 30–45 cuts after the coverage pass), 10–16 lines, 45–75 s is the sweet spot (90 s max).

## Shot rules (hard – the owner rejected episode 1 v2 for breaking them)

- **No cut into nothing.** Every shot shows its subject clearly from its first frame to its last:
  a face, a person, or a readable object (cash in a hand, croissants in the oven). Never a frame filled by an arm,
  a back, a wall, a door or a glowing blob.
- **Nobody half hidden.** A person who talks or reacts is fully visible: not behind a door frame, a wall edge,
  a fridge or another person. A character in the `door` mark of the kitchen stands in the frame of the door:
  use `door` only for the entrance moment, then `doorway` (inside the room) for every shot after it.
- **Inserts** (`insert`, `custom`) must show one object that reads at a glance on a phone. `insert` aims at the
  held prop automatically; a `custom` shot needs a clear line of sight to `look` (keep 0.3 m away from any body).
- `move: "snap"` is a lens punch-in (the camera stays put), so it is safe; do not fake it with custom positions.
- The build enforces this: `node tools/render.mjs <ep> --vis` casts rays from the camera to sample points on every
  subject at the start, middle and end of each shot (`qa/vis.json`); `qa.py --vis-only` fails below 85 % (close,
  medium, OTS, insert), 70 % (wide/two), 60 % (custom), 50 % (fit). `build.sh` stops before rendering if it fails.
  The check cannot judge readability: still look at the contact sheet and the first frame of every shot.
- Auto cuts (`"auto": true` in timeline.json) obey the same rules. Each carries alternative angles; `--vis` writes the
  first one that passes back into timeline.json. If none passes, QA fails on that shot: give the written shot a
  different preset/side or more room, or split it yourself in episode.json.

## Fresh session setup

```bash
git clone https://github.com/zapsepanta/patissier-serie.git && cd patissier-serie   # or the session's checkout
which google-chrome ffmpeg node python3
python3 -c "import numpy, scipy, PIL" || pip install --break-system-packages numpy scipy pillow
node -e "require('playwright')" 2>/dev/null || ls /opt/npm-tools/node_modules/playwright || npm i -g playwright
```

Push with `git -c push.negotiate=true push origin main`.

## Daily run

1. **Backlog first.** Read the Serienbibel "Folgen-Log". Any episode with status `wartet auf Credits`
   or `gebaut, nicht gepostet` is finished and published before a new one is written.
2. **Shop.** Run the Shopify query below, save the result, then
   `python3 -I tools/products.py <result-file> work/products.json`. Pick pieces from the top (newest).
   **Continuity beats rotation.** If the episode plays right after the previous one (same night, same scene, a few hours
   later without anyone going home), every character keeps exactly the outfit from the previous episode.json:
   set `"continues": true` and copy their `outfits` entries. Nobody changes clothes mid-conversation.
   New outfits only after a clear time jump (next day, "Am nächsten Morgen", a new place after sleeping): `"continues": false`.
   Only then rotate: do not repeat the same piece+colorway on the same character two days in a row if another New In piece fits.
   An episode has one outfit per character, so a flashback shows a Pâtissier wearer only if it is from the same day; older flashbacks use people without Pâtissier.
   If a carried-over piece is no longer active in the shop, write a time jump instead. `qa.py` enforces all of this.
3. **Write** `episodes/NNN/episode.json` (format below) from the bible's plan for this day.
   Kai wears at least one current piece; give Milo/Lina pieces when they appear.
4. **Voices.** `python3 -I tools/voices.py plan episodes/NNN` lists the lines and the character count.
   Check credits (see "Credits"). Then one `creative_create_flow` per episode and one `creative_generate_speech`
   per line: `model_id: eleven_v4`, `generations_count: 1`, `flow_id` of that flow, the voice id from the plan.
   Never call generate twice for the same line to "retry": every call is charged.
   Poll `creative_get_flow_run_status` (flow_id + session_ids) until done. Save the results to files and run
   `python3 -I tools/voices.py takes episodes/NNN <file> …` (stops if a line has no voice yet), then
   `python3 -I tools/voices.py fetch episodes/NNN`. Never commit `vo/takes.json`. The media URLs expire after about a day: fetch immediately.
5. **Build.** `tools/build.sh episodes/NNN work/products.json` (timeline → audio → render → mp4 → QA, ~8–10 min).
   It stops early with `FAIL shot N …` when a subject is hidden (see "Shot rules"): fix episode.json and rerun.
   QA must print `QA PASSED`. Then LOOK at `episodes/NNN/qa/sheet.png` AND at the first, middle and last frame of
   every shot (`node tools/render.mjs episodes/NNN --snap <t0+0.05>,<mid>,<t1-0.05>,…` with the times from
   timeline.json; PNGs in `snaps/`). Fix framing in episode.json and rebuild until every frame passes the shot rules.
   Also check: popup readable, subtitles inside the frame.
6. **Publish** (see "Publishing"). **TikTok slots are a fixed 16-hour grid:** `2026-12-12T17:00:00Z + k × 16 h`
   (Berlin in winter: 18:00 → 10:00 → 02:00 → 18:00 …; the grid is in UTC, so it shifts by an hour in summer time).
   Check Buffer `list_posts` for the TikTok channel. If two or more future grid slots already hold a series post,
   do not build (one episode always in reserve, shop pieces stay fresh). Otherwise the new episode takes the
   earliest grid slot that is free and at least 1 hour away. A slot that passed without an episode stays empty:
   never post off-grid or catch up.
7. **Commit** `episodes/NNN` (episode.json, timeline.json, vo/) and any engine fixes; push to main.
8. **Log** the episode in the Serienbibel "Folgen-Log": Nr, Titel, Datum, outfits, platforms + post ids, status.

### Shopify query (graphql_query)

```graphql
query($first:Int!,$after:String){ products(first:$first, after:$after, query:"status:active", sortKey:CREATED_AT, reverse:true){
  nodes{ title handle createdAt collections(first:5){nodes{handle}}
    variants(first:50){nodes{ selectedOptions{name value} media(first:1){nodes{preview{image{url}}}} }} }
  pageInfo{hasNextPage endCursor} } }
```

Pass the page size in the tool's own `first` argument (50), not only in `variables`: the tool's default of 10 wins and you would see 10 of 33 pieces.
`ProductVariant.image` is deprecated – use `variants.media`. Large results are saved to a file by the host; `products.py` reads both forms.

## episode.json

From Folge 15 on the file has `"style": "film"`, `premise` and `beats` instead of `shots` (see "Film mode"); a cut takes the same fields as a shot.

```json
{"n": 7, "title": "…", "hook": "POV: …", "next": "optional teaser", "continues": true,
 "outfits": {"kai": {"top": {"product": "<exact title>", "color": "<exact colorway>", "handle": "…", "img": "<variant image url>"},
                     "bottom": {…}}},
 "shots": [ {shot}, … ]}
```

`continues` (required from episode 2 on): `true` = plays directly after the previous episode, outfits must match it;
`false` = time jump, new outfits allowed.

Shot fields:
- `set`: `kitchen` | `block_night` | `fenster` | `revier` | `spaeti` | `treppenhaus` | `backstube`
- `cam`: `{"preset": "...", "on": "kai" | ["kai","mama"], "side": -1..1, "move": "push|static|pull|snap", "shake": 0..1}`
  - presets: `establish` (block_night crane into Kai's window), `fit` (tilt-up outfit reveal), `close`, `medium`,
    `wide`/`two` (`axis: "side"` optional), `ots` (`on`: the face, `from`: whose shoulder), `insert` (hands/prop), `low`,
    `custom` (`pos`, `look`, `fov`).
- `trans`: `"flash"` (white flash + whoosh + thump).
- `actors`: `{"<id>": {"at": "<mark>", "pose": "...", "hold": "<prop>", "look": "<id>|cam|none|oven", "enter": s, "exit": s,
  "walk": [t0,t1], "to": "<mark>", "ry": rad}}`
  - poses: idle, pockets, cross, hips, hold, tray, binoculars, shrug, point, wave, cash, notebook, facepalm, phone,
    knead (both hands slam down on the beat; with hold `dough` at mark `table` of the backstube), cheer (both arms up), eat (croissant at the mouth)
  - more actor fields: `eyes: "closed"`, `tilt` (head), `mood: "smile"`
  - props: dough, box, franz (open box, 20 Franzbrötchen with one missing), butter (open crate of gold butter packs, BUTTER on the front; pose `tray`), tray, croissant, cash, phone, binoculars, notebook, mug, bag, cup, handy (phone read in both hands, use with pose `notebook`; `insert` aims at it), dial / dial1 / dial11 (phone with that number typed in, pose `notebook`), note:WORD (police notebook with WORD written on the page, the last two letters underlined in red, e.g. `note:PATT`; pose `notebook`, `insert` aims at it), brief (letter KEIN GEWERBE, use with pose `hold`),
    key (old brass shop key hanging from the right hand, use with pose `point`; in a `medium` give the camera `side` -0.35 so the key stays in frame);
    pose `phone` + hold `mug` = a glass pressed to the ear (eavesdropping at the wall), no phone shown
- marks per set:
  - kitchen: oven, stove, sink, door, doorway, table, mid, fridge (hall light turns on when door/doorway is used)
  - block_night: entrance, car, car_side, street, lamp, bins, wall, police
  - fenster: window, room · revier: desk, front, board, mid, door
  - spaeti: counter_in, counter, fridge, door, mid, shelf · treppenhaus: door, landing, stairs, mailbox, bottom
  - backstube (Oma's old bakery at the corner of the block): oven (deck oven), table (behind the workbench: no `fit` there,
    the bench hides the legs), rack, counter_in (behind the display counter), counter (customer side), mid,
    door (shop door, back left: entrance moment only), doorway (inside, after entering),
    outside (in the street behind the shop window, facing in; needs flag `window`)
  - seats (kitchen, revier, backstube): `seat_l`, `seat_b`, `seat_r` around the table, in the kitchen also `seat_f` (back to the camera:
    leave it empty in front of the camera for the "one chair too many" picture). Whoever stands `at` a seat sits down, with any pose: the hands rest on the table for
    `idle`, `hold`, `tray`, `notebook`, `cash`; `cross`, `eat`, `phone` work too; not for `knead`, `fit` or walks (`to`). Table and chairs are there as soon as someone sits
    (or with flag `seats`), all camera presets follow the lower head. `wide` with three people in the kitchen needs `side` -0.5 to -0.7 (the fridge stands in front of `seat_r`);
    revier: the interrogation table in front of the pinboard, backstube: a table in front of the deck oven, `side` 0 works for both.
- `flags`: `seats` (table and chairs stay in the picture although nobody sits), `police` (block_night car + siren), `trunk` (trunk opens during the shot, add `slow` for 2.6 s), `trunk_open` (already open, for every shot after the reveal), `oven` (glowing oven; kitchen and backstube), `flicker`;
  treppenhaus only: `day` (morning light through the stair window);
  backstube only: `empty` (shop stands empty: dust sheet over the counter, ZU VERMIETEN in the window, dimmer; with `oven` the decks glow without goods),
  `fire` (flames out of the deck oven, for the winter 1986 flashback; use with `empty`, `oven`, `flicker`),
  `full` (croissants on the rack, in the display and on the bench), `window` (you can look out through the shop window).
- `sfx`: names or `{"name": "...", "at": s}`: siren, door, whoosh, hit, riser, click, phone, cash, trunk, knock, steps, ding, bam, slap (dough on the bench).
- `lines`: `[{"id": "05", "who": "kai", "text": "[stern] …", "brow": "up|down|one", "pause": s, "overlap": s, "gap": s}]`
  - eleven_v4 tags that work: `[calm]`, `[cold]`, `[serious]`, `[stern]`, `[nervous]`, `[sarcastic]`. Tags cost credits too. For banned tags see "Film mode".
- timing: `lead` (default 0.35), `tail` (0.45), `gap` between lines (0.2) – all three × 0.6 PACE – and `min` (1.0).
  Shot length follows the audio; long shots are then cut up automatically (see "Pacing and plot").
  A negative `tail` is a J-cut: the line keeps running over the next shot (give that shot a `min` long enough for the rest).
- `insert` takes `side` (swing around the prop) and `up` (camera height above it, default 0.2; 0.5 looks into a box), plus `fov`.
- Faces: `look: "<id>"` turns the head fully toward that person, often into a profile. For a readable face in a close-up use
  `look: "none"` or a mark near the camera (kitchen: `table`) and turn the body with `ry`.

- The old photo on the right wall of the backstube (Oma and her apprentice, 1986) reads in a `custom` shot: `pos` [1.3, 1.74, -1.62], `look` [2.19, 1.75, -1.75], `fov` 40;
  the boy alone: `pos` [1.5, 1.715, -1.70], `look` [2.19, 1.715, -1.71], `fov` 24.

New sets, props or poses go into `engine/js/sets.js` / `chars.js` and get tested with `episodes/test` first.

## Credits (ElevenLabs)

About 1 credit per character incl. tags; an episode is ~700–1,100. Before generating: `account_get_usage`,
remaining = `character_limit - character_count`.
- Enough (with 20 % margin): generate.
- Not enough: do NOT shorten lines, switch to a cheaper model or a worse voice. Write and commit the episode.json,
  log it as `wartet auf Credits`, send the user a push notification with the missing amount and the subscription page,
  and stop. The next run finishes and publishes it first. The reserve episode covers one missed day.

## Publishing

Every episode goes to:

| Platform | Account | Format | Route now |
|---|---|---|---|
| TikTok | patissierclo | TikTok | **Buffer** channel `6add0057778b240e2fb2d11e` (org `6adcfff7812d91152e90e527`) |
| Instagram | @patissierclo | Reel **and** Trial Reel | Series Publisher `patissier_instagram_trial` and `patissier_instagram_reel` |
| YouTube | Pâtissier | Short | Series Publisher `patissier_youtube_short` |

Never post this series to Instagram @zap.sepanta, including Trial, or to `personal_tiktok` / Buffer `sepanta.zap` or `thezapeffect_youtube`. Its public name is **Always cooking**. Pâtissier remains the brand.

**Buffer (TikTok):** `upload_asset` (video, filename) → `curl -sS -X PUT --data-binary @"<mp4>" -H "Content-Type: video/mp4" "<uploadUrl>"`
→ `list_assets` until ready → `create_post` with `mode: customScheduled`, `dueAt` = the grid slot from "Daily run" step 6 (in `+01:00`/`+02:00`, Berlin), `assets: [<id>]`, `metadata.tiktok: {isAiGenerated: true, isBrandOrganic: false, isBrandedContent: false}`. File must be < 100 MB.
Owner decision (2026-12-10): keep the AI label, never set TikTok's "Promotional content" label.

**Publisher (Instagram, YouTube):** Only for the owner's approved daily series **Always cooking** (internal routing slug `immer-am-kochen`; never display the slug or its former name publicly), use the dedicated tools below. Do not use the generic draft/approval tools for this series. They remain unchanged for other uploads.
0. **Cadence differs from TikTok.** The Publisher holds one episode per Berlin day and releases it at 18:00; it cannot
   follow the 16-hour grid and refuses to replace a reservation. So Instagram/YouTube get the episodes **in order,
   one per Berlin day**: each production run checks `publisher_series_status` for today and tomorrow and, for a free
   day, stages the oldest episode that is not staged yet (Folgen-Log). If that episode's final MP4 is not in the
   checkout, rebuild it with `tools/build.sh` (voices are in the repo, no credits) and stage that file.
   Instagram/YouTube therefore run behind TikTok; log the gap. For TikTok, take the caption from
   `publisher_series_caption({day})` for the Berlin day of the TikTok slot, unchanged (pinned snapshot if there is one).
1. Keep the existing Buffer TikTok route on its grid slot. Do not write to Buffer until the caption is read as in step 0. Use the same final, QA-passed vertical MP4. Read the actual dimensions and duration with ffprobe, the exact byte count, and a lowercase SHA-256 from the final file. Record the episode number and its actual planned Berlin publication date. Do not call reserve until QA has passed.
2. Check `publisher_series_status({day})` before staging. Reserve only the exact episode currently scheduled for that day via `publisher_series_reserve({series:"immer-am-kochen",day,episode,sha256,size,width,height,duration_seconds,qa_passed:true,title,caption})`. Use a YouTube title at most 100 characters, `Always cooking – Folge N: <Titel> #Shorts`. Before any Buffer write, read `publisher_series_caption({day})`, then reserve the episode with the exact returned `caption` to pin this revision. If the file is unavailable, the tool is not ready, or the reservation rejects the caption because it changed, re-read only the scoped tool or log the blocker. Never substitute old copy.
   `day` must be today or tomorrow (Berlin). Use 9:16 with at least 540×960 and 3–180 seconds. Maximum video size is 90 MiB; do not lower quality or shorten the video silently to fit.
3. If the returned status requires an upload, immediately PUT the final MP4 to the exact short-lived `upload.url` using the returned `upload.grant`: `curl --fail-with-body --upload-file "$FINAL_MP4" -H 'Content-Type: video/mp4' -H "X-Series-Upload: $GRANT" "$UPLOAD_URL"`. Treat the grant as a temporary secret. Never put it in Git, Claude Docs, chat, logs or diagnostic output. No public Drive links, Buffer CDN links, generic draft or test post. Check the same day's status again and record the episode ID; reuse it rather than submitting a replacement.
4. The existing `Pâtissier · Publisher-Freigaben` evening task checks the current Berlin day. It calls `publisher_series_deliver({episode_id,destination})` once for each eligible target starting at 18:00 Europe/Berlin, using the existing 18:07 run: `patissier_instagram_trial`, `patissier_instagram_reel`, `patissier_youtube_short`. Do not use any personal Instagram destination, including Trial; never add other targets or republish TikTok through the Publisher. If a matching old Publisher draft already has a verified post or an uncertain provider outcome, do not send a new series job for the same target. A provider outcome of `unknown` may only be reconciled via the same job; never restart the upload or replace it. Follow the tool's safe continuation instructions for the same provider job when processing/resumable; use status to distinguish standing authority, staged media, and verified publication. Record per-target result/ID/link only where actually verified.
5. For episode 1, use the existing TikTok post and exact final corrected video already used for it if available. If unavailable, do not resurrect an earlier cut or create a second TikTok post. No early publication or catch-up burst; report unavailable assets, provider blocks or partially published days accurately.

**Caption (all platforms, including YouTube description):** The owner’s existing Trial Reels `caption.txt` is the canonical source. Use `publisher_series_caption({day})` only, not a Drive folder or cached hard-coded text. The same pinned revision is used for TikTok text, both brand Instagram captions, and the YouTube description. Preserve the source text, interior line breaks, and hashtags; no added teaser or title. Read back the day’s pinned caption after reservation before scheduling the one existing Buffer slot. New edits to the file apply to the next unpinned episode. Keep native AI labels; no promotional-content label.

## Quality chain (do not loosen)

- Frames are lossless PNG (`render.mjs`), polygon edges 4x MSAA (`core.js`).
- Encode (`build.sh`): RGB → BT.709 YUV with accurate rounding, colour tags set, x264 high/4.2, crf 12, `aq-mode=3`
  against banding in night scenes, capped at 85 MiB. AAC 320 kbps, 48 kHz.
- Audio (`audio.py`): no saturation, voices high-passed with a little presence, light rooms, glue compressor,
  mastered to −14 LUFS with true peak ≤ −1 dBTP (the playback level of TikTok, Instagram and YouTube). `qa.py` checks it.
- Music up front (owner, 2026-12-14): the beat plays at full strength from the first frame (`MUSIC` 0.4). Voices duck
  its top band (snare, hats, pad, bell) by 80 % and kick/808 by 55 %, which keeps it about 20 dB under the voices in
  the speech band. The owner found 0.6 with lighter ducking too loud against the dialogue: never raise it under speech. Film mode uses this beat as it is. It stops 0.3 s before every `trans: "flash"` and drops back in on the reveal. The bell `MOTIF` is the
  series theme: keep it. Auto cuts snap to the beat's 8th-note grid (140 BPM, `BEAT` in timeline.py).
- ElevenLabs via the MCP delivers 128 kbps MP3 voices; there is no format option. That is the voice ceiling: never re-encode the mp3s.

## Known issues (engine backlog)

The weekly Writers Room run fixes one item per week, tests it with `episodes/test` and commits it.

- Face textures are 40×48 px: fine for the PS1 look, but the faces are the softest part of a close-up now.
- Sleeve textures from tex.py can look slightly bent when the shop photo shows folded arms.
- Seven sets: U-Bahn, Hinterhof and Barbershop from the bible do not exist yet.

## Files

- `cast.json` – looks, voices (fixed: Kai Sam, Milo Lars, Lina Fiona, Mama Carmen, Krause Reinhardt, Brandt Marek,
  Becker Chris, Oma Elisabeth, Dome Jordi, Block B Kalle) and the `patissier` flag.
- `engine/` – three.js r169 PS1 renderer at native 1080×1920 with 4x MSAA (vertex snap and dither on a 540×960 grid keep the PS1 feel) (`index.html`, `js/core.js`, `chars.js`, `sets.js`, `main.js`), fonts, lib.
- `tools/` – `products.py`, `tex.py` (shop PNG → textures), `voices.py`, `timeline.py`, `audio.py`, `render.mjs`, `qa.py`, `build.sh`.
- `episodes/NNN/` – episode.json, timeline.json, vo/ (mp3 + word timings) are committed; frames, mp4, mix, tex are not.

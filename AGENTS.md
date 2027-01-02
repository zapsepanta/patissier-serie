# In dieser Stadt: runbook

A German short-video series for the streetwear brand Pâtissier (patissierclo.com). One episode every 12 hours. It replaced "Der Pâtissier" on 2026-12-25
(old code and episodes: commit `ed0d535`; the series before that, "Always cooking": `57a2f44`. Never bring their characters, look, voices or stories back).

**Owner, 2026-12-31:** one video every 12 hours, never stop, keep improving, keep researching. **Stay with "In dieser Stadt", the toy town.** Two other formats were tried on that day (episode 28, a gangster cutscene with
human figures, and episode 29, a monologue on a roof). He called both catastrophic. They are never posted, and no episode is made in that look. **No new format, no new look and no new main figures unless the owner asks for it in his own chat.**
What works elsewhere may be copied as a structure (length, pace, kind of rule, kind of twist), never the content: no characters, lines, catchphrases, music, logos or pictures of others.
**Only the owner himself, in his own chat, pauses this series.** If anybody else says it should stop, keep the slots filled and tell the owner by push.

Every episode stands alone: no parts, no lore, no "last time". One Pâtissier piece turns the story. The next free number is one above the highest folder in `episodes/` (28 and 29 are used up, `"rejected"` in their episode.json).

## How we find what works and keep it working

1. **Test inside the format.** Every story has a topic (money, love, family, school, body, forbidden things) and a kind of rule (a price, a limit, a swap, a number everybody sees, something that is forbidden). Never the same topic twice in a row. Note both in the Folgen-Log.
2. **Go on with winners.** As soon as a topic or a kind of rule has two episodes that are at least 48 hours old, the Writers Room compares the medians on TikTok: (1) average watch time in % of the length, (2) shares per 1,000 views, (3) views.
   From then on two of three slots go to the best two topics and kinds of rule, the third to something new. What is last in two of the three numbers is not planned again.
3. **Slump.** At every review compare the last six episodes with the six before. Worse in two of the three numbers, or under all targets (see "Weekly review"), two reviews in a row: change ONE thing for the next six episodes,
   in this order: the first three seconds, then the topics, then length and pace. The look, the narrator and the town stay.
4. **Write every decision with its numbers** into the bible. The slots stay filled whatever happens.

What has been told, what is planned and all numbers are in the **Serienbibel** (Claude Doc): project `89cf8a36-729b-46b0-950e-9898c88470de`, tab body `b6cd1e02-2b44`.
Read it before writing. This file is the procedure.

## What we know (numbers from 2026-12-31, they beat every older opinion)

| Finding | Numbers | Rule |
|---|---|---|
| We cut far too fast | episodes 25-27 (first version): a cut every 0.61-0.75 s. "In this town" hits: about 1.3 s. 3dDamien: one shot per line, about 2 s | 0.85-1.6 s on average, `qa.py` checks it |
| Too much story | episode 25 (one wish, one counter, two people): 38 % watched on TikTok, 54 % on Instagram. Episode 26 (six ideas, 39 s): 16 % | one wish, one obstacle, at most four people, 24-36 s |
| Nobody sends it to anybody | our AI episodes: 0-3 shares. The owner's 9-18 s clips with real people: 34-61 % watched, 4-56 shares | before recording, write down who sends this to whom and why. The end label asks for exactly that |
| Instagram likes us more than TikTok | episode 25: 5,112 views as a reel, 2,627 as a trial reel, 462 on TikTok | never judge an episode by TikTok views alone |
| The "In this town" wave is ebbing | virlo.ai on "In this town Roblox story", 2026-12-31: 1 creator in the last 7 days, 44 the week before (one source) | the format alone carries nobody any more. Every story needs its own reason to be sent today: a date, a habit, a friend it fits |
| What carries 3dDamien (15 reels measured by somebody else) | story skits of 37-75 s: 85,000-1,240,000 views; advertising skits: 11,000-39,000 | the piece is a joke or a mistake in the story, never a pitch |

## Why the toy town looks like this (numbers, 2026-12-25)

| What | Numbers | Rule for us |
|---|---|---|
| Our two AI series (20 TikTok episodes with numbers) | 125–970 views, 0–1 shares, watched for 2–8 s | No serial story, no gangster mood, nobody has to know anything |
| The owner's clips with real people in the same weeks | 900–2,800 views, 4–51 shares, mostly 9–18 s long | Short. People, faces, clothes big in the picture |
| "In this town" stories (TikTok, Nov 2026) | 94 M, 57 M, 24 M, 13 M, 12 M | One rule that is clear in one sentence and visible in one picture |
| The pure "huss" grind joke | biggest copy account 82.6 M plays in one week, 4.7 M in the next | The joke is worn out. At most a quote with a twist of our own, never the format |
| 43 Shorts of one rule-story channel | up to 60 s: median 179,000 views; 61–75 s: 48,000; longer: 33,000; numbered sequels: 28,000 | Stay well under 60 s, never number episodes for the viewer |
| Same channel, its hits | forget everything at 12 (2.5 M), candy illegal (0.38 M), the sea disappeared (0.36 M), rent a dad (0.31 M) | Rules about growing up, love, family, money, forbidden everyday things |
| Voice and cut of the big ones | 3.8–4.7 words per second, 170–213 Hz, a cut about every 1.3 s, one bold white word at a time, beat 8–12 dB under the voice | Same tempo and cut (one picture per sentence, not per half sentence), checked by `tools/qa.py`. The narrator's take is about 155 Hz, so `PITCH` in `tools/timeline.py` lifts him by 3 semitones to about 185 Hz (owner, 2026-12-25: he wants the pitched-up voice). Never record or mix him unpitched |

Sources: growthcurve.co (huss huss huss), makeviral.ai (in this town), vidiq.com (@inthistown-q5v), our own Buffer metrics. The format is free for everybody; the wording, characters, sounds and music of others are not.
We never use the original audio, the word "Roblox" or its look one to one: own figures, own voices, own beat (`assets/theme.mp3`, 140 BPM, computed note by note by `tools/beat.py`).
**Music never comes from ElevenLabs:** the Starter plan does not cover music for a company. A new beat is written in `tools/beat.py`.

## Sound (owner, 2026-12-31: doubled syllables, glitches and jumps in loudness are irritating)

- **Cut the voice only where the take is silent.** The times of the recogniser are up to 0.2 s off. `borders()` in `tools/timeline.py` looks at the waveform, and the build stops when a piece of a take would be used twice.
- **Even loudness.** Every sentence is levelled by ear (`level()`), quiet words are lifted, and the music never goes silent and never jumps up between words. `"drop"` only takes the music down a little.
- **The voice sometimes says more than the script** (episode 30: a line spoken twice, episode 31: two pants before a line). `extra_speech()` in `tools/timeline.py` stops the build when a word holds a real pause inside.
  Then look at the energy there, cut or mute the surplus in `vo/<who>.mp3` and move the times in `vo/<who>.json`. Never record again for that, and leave "out of breath" out of the voice tags.
- `qa.py` checks both: sentences at most 2.5 dB apart, no hole deeper than 26 dB under the voice.

## Rules that always hold

1. **No drugs, no weapons, no violence**, nothing sexual, nobody is mocked for body, origin or poverty. Mila and the narrator are 17: sweet and funny, a hug at most.
2. **The clothes decide the story.** One piece is the loophole, the proof, the prize or the mistake. Take the piece away and the story no longer works. Nobody praises it, nobody says "buy", no price, no discount.
   Exactly ONE product card (`popup`) appears at the moment the piece decides the story.
3. **The characters always wear our clothes** (owner, 2026-12-31): everybody in the picture, in every format, main people and extras. Somebody wears something else only when that costume is the joke (the knight in 27).
   `qa.py` wants at least 75 % of all people in the pictures in Pâtissier (70 % with the reason in `"costumes"`). Extras in a T-shirt get a New Era v1 Tee or a Waffle Long Sleeve, not a plain shirt.
   **The pieces rotate** (owner): `python3 tools/wardrobe.py` lists every active piece, "New In" first, the longest unworn on top. Take from the top what suits the story. A piece in one colour then rests for two episodes (`qa.py` checks it).
   **"New In" first** (owner; shop collection `latest-collection`): the piece on the product card comes from it. Older pieces only if the story really needs one, with the reason in `"not_new_in"`.
   **A new collection comes about every two and a half months** (the last one on 2026-10-13, so the next one is due). When `wardrobe.py` shows a "New In" piece as NOT BUILT, build it before the next script, exactly like the shop photo, and use it in the next three episodes.
   Only pieces that are ACTIVE in Shopify now.
4. **German**, short, spoken, dry. No whispering, no explaining, no moral.
5. **Marked as AI-generated** wherever the platform offers it. Never TikTok's "Promotional content" label.
6. Quality never drops because of credits (see "Credits").
7. Never ask for or type passwords or API keys. A Publisher draft request is never an approval.
8. Never post to Instagram @zap.sepanta (including Trial), `personal_tiktok`, Buffer `sepanta.zap` or `thezapeffect_youtube`.
9. Never delete anything on a platform.

## The script

- **First sentence:** "In dieser Stadt …" plus the rule, at most ten words, present tense. A stranger must see the picture and ask himself how anybody lives like that.
- **Then one or two quick examples** of how the town lives with it (school, barber, mayor, bus). Each is one picture and one joke, two seconds each.
- **Then he wants something** that this rule makes hard. Something every 15-year-old wants: say something to her, stay out, not be embarrassed, win against his grandmother.
- **He tries, it goes wrong** in a way that only this rule makes possible.
- **The piece turns it**, without a speech.
- **Second person gets the punchline** (one line, at most seven words).
- **Last sentence** turns the rule on the video itself or on the viewer and leads back to the first sentence.
- `next` label: a question everybody can answer in the comments in three words ("Du hast 3 €. Was sagst du?").
- 75–105 words for the narrator, 1–12 for others. Main clauses. Every sentence is a picture. Average sentence under eight words.
- If the rule has a number, let it run in the picture (`meter`): a counter that never stops is a reason to stay. It must end exactly where the story says.
- Test before recording: tell it in ten words. Swap the rule for another one: if the story still works, it is not about the rule, write a new one. Would a 16-year-old send it to somebody? To whom, and why?

## Production run

1. **Setup.** `pip install --break-system-packages opencv-contrib-python-headless pillow scipy numpy`; `ffmpeg` needs `rubberband` (`ffmpeg -filters | grep rubberband`); Chrome and playwright. `git checkout main && git pull`.
2. **Slot.** TikTok posts go out every day at 06:00 and 18:00 Europe/Berlin (owner, 2026-12-31: one video every 12 hours). List the Buffer posts of channel `6add0057778b240e2fb2d11e`
   (organisation `6adcfff7812d91152e90e527`), without a `status` filter. If two or more future slots already hold a post (drafts do not count), build nothing and go to step 9.
   Otherwise take the earliest free slot at least 1 h away; topic and kind of rule come from "How we find what works and keep it working". Never post off the grid, never catch up a missed slot.
3. **Shop.** Run the Shopify query below (page size 50 in the tool's own `first` argument), save it, `python3 tools/products.py <file>`. A colour or product that is new: `python3 tools/products.py colors`, then look at its photo in `work/shop`;
   a product without a 3D version is added to `piece()` in `engine/js/people.js` exactly like the photo.
   Then `python3 tools/wardrobe.py`: decide now who wears what.
4. **Script.** Unfinished first: a folder in `episodes/` that has no TikTok slot in the Folgen-Log is finished before anything new. Otherwise the next story of the plan. Folder `episodes/NNN` = `n` (the first one is 025; the Publisher counts on from there).
   Write `episode.json` (model: `episodes/027/episode.json`), then rewrite the text once from the top with "The script" beside you.
5. **Voices.** `account_get_usage` first. `python3 tools/voices.py plan episodes/NNN`, then per person ONE `creative_generate_speech`
   (`model_id: eleven_v4`, `generations_count: 1`, `flow_id: nujip2HBjm73AB6WjvDm`, voice id from the plan, the text exactly as printed).
   Poll `creative_get_flow_run_status` with `_save_result_to_file`, then `python3 tools/voices.py fetch episodes/NNN <file> …`. Never start a generation twice: each is charged.
   Still `pending` after 15 minutes: commit the script with all ids, log it as "wartet auf ElevenLabs", end the run. The next run picks it up.
   At most 600 characters in all takes together, tags included (see "Credits").
   A person without a voice in `cast.json` gets one with `creative_list_voices` (German, fits the role) and keeps it. Tags for the narrator: `[fast, deadpan, telling a crazy story to a friend]` at the start, single ones where the mood changes.
6. **Cuts.** `python3 tools/timeline.py episodes/NNN`, `node tools/render.mjs episodes/NNN --check` (nobody hidden, nobody outside the picture), `node tools/render.mjs episodes/NNN --snap mid` and `python3 tools/sheet.py episodes/NNN 7 0 21` / `7 21`: look at the sheets.
   25 s for all stills, so repeat until every cut is good. Questions per cut: does the picture show the sentence? Is the face free of coins, labels, cards? Do two neighbouring cuts differ in size or angle? Are P and word mark visible where the clothes matter?
7. **Build.** `tools/build.sh episodes/NNN` (10–15 min, run it in the background with a long timeout) until it prints `OK`. Never loosen `qa.py`. Then look at `qa/sheet.jpg` once more.
8. **TikTok** through Buffer: `upload_asset` (file name, exact size), `curl --fail-with-body -X PUT --data-binary "@<mp4>" "<url>"`, `list_assets` until ready,
   `create_post` with `schedulingType: automatic`, `mode: customScheduled`, `dueAt` = the slot, `text` = the caption from `publisher_series_caption({day})` for the Berlin day of the slot, exactly as returned,
   `metadata.tiktok: {isAiGenerated: true, isBrandOrganic: false, isBrandedContent: false}`.
9. **Instagram and YouTube**: see "Publisher".
10. **Commit** `episodes/NNN` and tool changes, `git -c push.negotiate=true push origin main`.
11. **Bible:** add the row to the Folgen-Log and set the story to "erzählt" in the plan. Fewer than eight planned stories left: add new ones that pass the tests in "The script".

### Caption (owner's decision, 2026-12-22)

Every episode on every platform carries exactly the text of the owner's `caption.txt` (Google Drive). `publisher_series_caption({day})` returns it. Read it fresh for every post, change nothing, add nothing.
If it reports the mirror as missing or stale, do not post with an old or own text: log it and tell the owner.

### Shopify query

```graphql
query($first:Int!,$after:String){ products(first:$first, after:$after, query:"status:active", sortKey:CREATED_AT, reverse:true){
  nodes{ title handle createdAt collections(first:20){nodes{handle}}
    variants(first:50){nodes{ selectedOptions{name value} media(first:1){nodes{preview{image{url}}}} }} }
  pageInfo{hasNextPage endCursor} } }
```

## episode.json

- `topic`, `rule` (kind of rule) and `sends_to` (who sends it to whom, and why): one line each, for the Writers Room.
- `n`, `format`, `title`, `premise` (one English sentence), `hook.text` (label for the first 2.3 s: the rule in at most 24 characters, one line if there is a counter), `next.text` (end label, a question).
- `meter` (optional): `{"label", "unit", "max", "mode": "words"}` counts every word of the narrator, or `{"label", "unit", "start", "mode": "keys"}` with `"meter": value` in the cuts where it changes, or `"meter": [from, to]` for a number that runs during the cut (in step with `grow`). `"meterLabel"` in a cut renames the counter from there on (model: `episodes/033`, at the end it measures the viewer: "DU"). `pre` = sign before the number.
- `gold`: words that turn yellow in the captions (lower case).
- `tempo` (optional): pace of the narrator for the whole episode instead of 1.12. A slow take gets 1.2–1.25; aim at about 7.5 syllables per second and 30–39 s. Sentences of the take that no beat uses are skipped.
- `takes`: exact text per person with voice tags. `outfits`: `person → fit name → {"top", "bottom"}`; a shop piece is `[product, colour]`, everything else `{"kind", "c", "c2", "tie", "short"}`
  with kind `plain stripes puffer suit shirt apron cardigan armor robe feathers` (tops) or `plain jeans skirt` (bottoms).
- `scenes`: `name → {"set", "opts": {"snow", "time": day|sunset|snow|night, "gold", "board"}, "who": {person: state}, "props": []}`. Sets: `street plaza class salon park market bedroom shop returns shelf kitchen wardrobe zelle flur mini stube sammlung` (`shelf` takes `labels`, `wardrobe` also `"time": "dark"`, `class` `"leer": true` = without desks, `flur` is the school corridor with hooks and a bench, `mini` is the whole town at 1:9: who stands at the origin is a giant, `grow` 0.11 makes him normal, `stube` is the living room at Christmas, with `"alt": true` weeks later: bare tree, pizza boxes, `sammlung` is a wall of 40 zippers, `pieces` = the different ones). New places go into `engine/js/sets.js`.
- `beats` run through the takes in order: `who`, `text` (words exactly as in the take, `|` = cut), `cuts` (as many as text parts), `lead`/`tail` seconds of air, `tempo`. A text that starts with `|` gives a silent first cut as long as `lead` (something appears, then somebody speaks).
- cut: `s` scene · `who` changes to the people of the scene (`null` = not in this cut) · `cam` · `talk` whose mouth moves for the narrator's words (others move by themselves) · `trans` `whip` (`dir` ±1) or `flash` · `drop: true` music a little quieter ·
  `lines` speed lines · `punch` size of the zoom hit · `shake` · `gray` · `coins` who spits a coin per word (`coinsAll` for everybody's words, `pre` = coins already flying) · `tag` `[text, colour]` small label under the captions · `props` · `popup` `{"who", "fit", "pieces", "dur"}` (`at` may be negative: the card comes with the cut before; it must be gone before a second face stands at the right) ·
  `sfx` files in `assets/sfx`, `{"name", "at", "gain"}` · `capY` moves the caption.
- person: `at` `[x, z]`, `to`, `y`/`toY`, `rot` degrees (0 looks at the camera side +z), `fit`, `face` `neutral happy smug shock sad angry love dead cold strict sus cry nervous sleep grin`, `look` `[x, y]`,
  `do` `idle stand walk run sneak talk point board shock cheer shiver give reach shrug pockets hug vibe dance sit dangle yay nope push peek dig lie snip megaphone phone wave facepalm fall carry pray crossed slam hero desk breit notiz climb zeig scheuch arme jagd umarm umarmt trag reit haelt`
  (`desk` sits and writes at the prop `schooldesk` at the same place, `dangle` sits on an edge, `yay` the same with arms up, `nope` shakes the head, `peek` looks into something, `lie` needs `"pitch": -1.5708`, `breit` shows how wide the piece is, `climb` climbs up something, `zeig` holds something up beside the face, `scheuch` waves something away from the ear, `notiz` writes with `hold` `pen` and `hold2` `paper`, `arme` opens the arms, `jagd` runs after somebody with open arms, `umarm` + `umarmt` are two people who hug: `at` x = ∓0.47, `rot` ±90, `turn` ∓1.2 (model: `er()` and `sie()` in `episodes/034`), `trag` carries the one who does `reit` on the shoulders: same x, z - 0.35, `y` 1.28, the next one on top at 3.1, then 4.55, `haelt` holds something far out at the side),
  `hold` `bag megaphone stick scissors phone bottle coin paper milk pen` or `note:6` (a marked maths test, always upright), `kelle` (a red sign NEIN) or `piece:<product>|<colour>` (a shop piece on a hanger, with `haelt`) (`left: true`; `hold2` = the left hand as well), `show` seconds until the person appears, `hat` `headphones tophat cap beanie police crown santa towel helmet helmet_rust chicken goggles peel halo`, `hang` text on a paper tag at the chest, `sticker` text on the forehead, `ring` a swimming ring (`2` = two of them), `hood: true` (zippers), `sack: true` (zippers: the hood lies open behind the head, big enough for somebody tiny), `ride` `{"on": person, "at": [0.76, 1.03, -0.16]}` with `"grow": {"all": 0.2}` (sits in that open hood), `hair`, `over` text above the head, `grow` `{"head"|"neck"|"all": [from, to]}`, `spin`, `as` (the same person twice).
- `cam`: `on` person, list of persons or `[x, y, z]` · `size` `eyes face bust half body wide` · `az`, `el` degrees, `dist` factor, `side`, `up`, `roll`, `fov`: a value or `[from, to]` · `abs: true` angles in the room instead of around the person. The head is kept below the counter by itself.
  Somebody tiny or gigantic: `on` as coordinates and `dist` to match, `az` with `abs: true`. A camera 0.2-0.3 above the floor puts a tiny one in front and the whole other person behind him into one picture.
  A cut without words: a beat without `who`, `"dur"` seconds in the cut (the silent joke at the end of 033).
  No cut under 0.3 s: move the `|` or give the beat `lead`. With a product card (it sits at the right) use `side` 0.4–0.6 so that the person stands left. Two people: `size` `bust` or `half`, `abs: true`.
  The picture is only 0.39 × distance wide: two people at x = ±0.9 need `on` `[0, 2.5, 0]`, `half`, `dist` 1.4–1.5; with a school desk or three people 1.6–1.8.
- props: `coins gold coin bench tree pine chair car lamp bottles bag table desk box heart sign door toaster toast shopbag bagview pallet laundry receipts receipt dummy count arch feather plug socket puddle rack hedge fridge tonne schooldesk zebra ampel milk phone koffer see polizei feuerwerk gitter urkunde zipperxl leinwand beamer spinnweb schrank kelle brokkoli uhr` and `{"prop": "piece", "piece": [product, colour]}` for a piece on its own (a zipper with `"hood": true` hangs on a hook with its hood open); `at`, `to`, `rot`, `pitch`, `scale`, `spin`, `tumble`, `bob`, `pop`, `fall` (drops from the sky in so many seconds).
  `hedge` (`w h d`, `camo` `khaki`/`gray`) has exactly the print of the camo long sleeve: who stands half inside (front of the hedge = front of the chest) is only a face and two hands. `fridge` and `tonne` open by themselves, somebody can sit or stand in them (kitchen: `"nofridge": true`). `see` is a lake, a swimmer stands at y -1.1.
  `urkunde` is a written resolution with the stamp GESETZ (`text`, `stamp` seconds until it comes down). `gitter` are prison bars (set `zelle`), a face at x = 0 is free. `polizei` is a car somebody can stand in (same x, z - 0.1, `y` 0.62).
  `schrank` is a wardrobe whose doors open by themselves (`wait` seconds, `"open": true`), somebody stands inside at the same x, z - 0.1, `y` 0.2. `uhr` is the face of the town clock (`von`, `bis` in minutes of the day, `in` seconds). `kelle` with `"broken": true` is in two halves.
  `leinwand` is a projector screen (`text`, `off` seconds until it says KEIN SIGNAL).
  `zipperxl` is one zipper for two or three people (`piece`, `n`, `skins`, `arms` `walk wide wave point rest`, `walk`): they stand in it with `"in": true` at x = ±0.6, or -1, 0, 1 (model: `episodes/032`).

A new action, face, prop or place is a few lines in `engine/js/`. Add it when a story needs it, never bend a story around what exists. Every episode should have one picture nobody has seen before.

New sound: `creative_generate_in_flow`, `node_type: sfx`, `model_id: eleven_text_to_sound_v3` (17 credits), cut it to under 1.5 s, file into `assets/sfx`.

## Publisher (Instagram Reel, Trial Reel, YouTube Short)

It holds one episode per Berlin day (18:00) and accepts only today or tomorrow. TikTok gets two a day, so Instagram and YouTube get **the episode of the 18:00 slot**, the same file on the same day. The 06:00 episode stays on TikTok until the Publisher takes a second slot; never catch up.

1. `publisher_series_status` for today and tomorrow. Free day: stage the episode that TikTok gets at 18:00 on that day.
2. `publisher_series_caption({day})`, then `publisher_series_reserve` with `series: "immer-am-kochen"` (internal name only), `episode` = `n`, the exact caption it returned, size, sha256, width, height, duration of the mp4, and
   `title` = `In dieser Stadt – <Titel> #Shorts` (confirmed by the owner on 2026-12-26, accepted by the Publisher for episode 25 and up). Never reserve one of these episodes under the old name "Der Pâtissier – Regel …".
   Refused all the same: reserve nothing, write the exact error into the Folgen-Log, tell the owner, go on with TikTok.
3. PUT the file to `upload.url` with the header `X-Series-Upload: <grant>`. The grant is a secret: never in Git, docs, chat or logs.
4. The 18:07 task delivers. Episodes with number 24 or lower belong to the old series and are never delivered or staged again.

## Credits (ElevenLabs, 40,000 per month, renewal around the 9th)

**Since 2027-01-01 `eleven_v4` costs 1 credit per character (before: half), voice tags included,** and a new sound 17. Papa's voice costs more than double (58 for 26 characters). Episode 033 cost 935, 034 622, 035 599. Two a day only fit into 40,000 a month if all takes of an episode together stay under 600 characters:
about 500 for the words and very few, very short tags (`[fast, deadpan]` once at the start, `[shy]` where the mood really changes). Reuse the sounds in `assets/sfx`. Pictures and music cost nothing. Not enough credits: no worse voice or model. Commit the script, log it as "wartet auf Credits", tell the owner the missing amount and the subscription page.

## Weekly review (Writers Room, Wednesday and Sunday)

Per episode after 48 h, per format: views, average watch time in seconds and in % of the length, shares, comments. Targets: at least 35 % watched, 5 shares per 1,000 views, 1,500 views. Then decide by "How we find what works and keep it working".
Look at rule, first picture, length and kind of story (love, family, money, school, absurd body). Do more of what the best two have in common. One change per review, written into the bible with the number it should move.
Three episodes in a row under 6 s: change the first three seconds first.

## Files

`cast.json` people, voices, looks · `engine/` the 3D town (three.js r169: `core.js` geometry, `people.js` figures and clothes, `sets.js` places and props, `main.js` camera, captions, counter; `nacht.js`, `human.js` and `humans/` belong to the rejected episodes 28 and 29, do not use them) ·
`assets/` theme, sounds, logos, measured shop colours, camo prints cut out of the shop photos (`art/camo-*.jpg`, a new print works the same way: `camo` in `piece()`) · `tools/` products, voices, timeline, beat, audio, render, sheet, qa, wardrobe (what to wear next), build · `episodes/NNN/` episode.json, timeline.json, vo. mp4, qa and snaps are not committed.

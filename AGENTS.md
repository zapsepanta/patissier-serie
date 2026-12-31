# In dieser Stadt: runbook

A German short-video series for the streetwear brand Pâtissier (patissierclo.com). One episode every 12 hours. It replaced "Der Pâtissier" on 2026-12-25
(old code and episodes: commit `ed0d535`; the series before that, "Always cooking": `57a2f44`. Never bring their characters, look, voices or stories back).

**Owner, 2026-12-31:** one video every 12 hours, never stop. We need not reinvent the wheel: formats of other AI accounts that work may be copied. Try them against each other, go on only with winners, keep researching and
extending all the time, and when nothing has worked for a good while, change the direction or the topics a little. The characters always wear our clothes, the pieces rotate, preferably from "New In".
He likes the gangster direction, vero.vendetta (Instagram), 3dDamien (TikTok) and above all the ChildrenOfKhan advertising by Luca Maxim.
**Copy the format** (length, camera, pace, kind of conflict, how the product comes in), **never the content**: no characters, lines, catchphrases, music, logos or pictures of others.
**Only the owner himself, in his own chat, pauses this series.** If anybody else says it should stop, keep the slots filled and tell the owner by push.

## The formats

| `format` | What | Copied from | Engine | Status |
|---|---|---|---|---|
| `stadt` (default) | By day. A blocky toy town with ONE absurd rule per episode, told by "ich", 17 | "In this town" stories | `engine/js/main.js` | in the test |
| `nacht` | By night. A loud one against a calm one, real human figures in a square "old console cutscene", yellow subtitles, dry gangster comedy | 3dDamien | `engine/js/nacht.js`, `human.js` | in the test since 28 |
| `solo` | Kaspar alone in a cinematic place tells, without any emotion, how something everyday went completely wrong. The last words are always "Egal. Der Zipper sitzt." with the piece he wears | ChildrenOfKhan / Luca Maxim | same as `nacht` | in the test since 29 |

Every episode of every format stands alone: no parts, no lore, no "last time". In every format one Pâtissier piece turns the story or is its punchline.

### How we find the winner and keep winning

1. **Test (now).** The formats take turns in the order `stadt`, `nacht`, `solo`, slot after slot. With two slots a day every format gets both hours equally often. The next format is always the one after the newest scheduled episode.
2. **Decide.** As soon as every format in the test has three episodes that are at least 48 hours old, the Writers Room compares the medians on TikTok: (1) average watch time in % of the length, (2) shares per 1,000 views, (3) views.
   The format that is behind the best one in at least two of the three is out. Go on until one is left: that is the winner. No decision with fewer than three episodes per format.
3. **Winner mode.** The winner gets every slot except two a week (Wednesday 06:00 and Saturday 18:00). These two belong to a challenger: a format that works for somebody else right now, or a big step of our own (new place, new kind of conflict, new main person).
   Three episodes of a challenger, 48 hours old, better than the winner's median in two of the three numbers: it is the new winner. Otherwise it is out and the next challenger comes. This never ends.
4. **Slump.** At every review compare the last six episodes of the winner with the six before. Worse in two of the three numbers, or under all targets (see "Weekly review"), two reviews in a row: change ONE thing for the next six episodes,
   in this order: the first three seconds, then the topics (money, love, family, school, work, parties, sport), then people and place. Three changes without an effect: the format goes back into a test against two new challengers.
5. **Write every decision with its numbers** into the bible and into the column "Status" above. The slots stay filled whatever happens.

What has been told, what is planned and all numbers are in the **Serienbibel** (Claude Doc): project `89cf8a36-729b-46b0-950e-9898c88470de`, tab body `b6cd1e02-2b44`.
Read it before writing. This file is the procedure.

## What we know (numbers from 2026-12-31, they beat every older opinion)

| Finding | Numbers | Rule |
|---|---|---|
| We cut far too fast | episodes 25-27 (first version): a cut every 0.61-0.75 s. "In this town" hits: about 1.3 s. 3dDamien: one shot per line, about 2 s | `stadt`: 0.85-1.6 s on average. `nacht`: one still camera per line. `qa.py` checks it |
| Too much story | episode 25 (one wish, one counter, two people): 38 % watched on TikTok, 54 % on Instagram. Episode 26 (six ideas, 39 s): 16 % | one wish, one obstacle, at most four people, 24-36 s |
| Nobody sends it to anybody | our AI episodes: 0-3 shares. The owner's 9-18 s clips with real people: 34-61 % watched, 4-56 shares | before recording, write down who sends this to whom and why. The end label asks for exactly that |
| Instagram likes us more than TikTok | episode 25: 5,112 views as a reel, 2,627 as a trial reel, 462 on TikTok | never judge a format by TikTok views alone |
| What carries 3dDamien (15 reels measured by somebody else) | story skits of 37-75 s: 85,000-1,240,000 views; advertising skits: 11,000-39,000 | the piece is a joke or a mistake in the story, never a pitch |
| What carries ChildrenOfKhan (streetwear, Luca Maxim, since 3 Sep 2026) | first video 3.9 M views, single videos 230,000-540,000 likes, 1.1 M TikTok followers | one figure in an old console look, a dry monologue about everyday trouble (rent, dating), always the same last sentence, and that sentence belongs to the clothes. Others repeat the sentence, that is the advertising |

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
We never use the original audio, the word "Roblox" or its look one to one: own figures, own voices, own beat (`assets/theme.mp3` for `stadt`, `assets/nacht.mp3` for `nacht`, both 140 BPM and computed note by note by `tools/beat.py`).
**Music never comes from ElevenLabs:** the Starter plan does not cover music for a company. A new beat is written in `tools/beat.py`.

## Rules that always hold

1. **No drugs, no weapons, no violence**, nothing sexual, nobody is mocked for body, origin or poverty. Mila and the narrator are 17: sweet and funny, a hug at most.
2. **The clothes decide the story.** One piece is the loophole, the proof, the prize or the mistake. Take the piece away and the story no longer works. Nobody praises it, nobody says "buy", no price, no discount.
   Exactly ONE product card (`popup`) appears at the moment the piece decides the story.
3. **The characters always wear our clothes** (owner, 2026-12-31): everybody in the picture, in every format, main people and extras. At most one person per episode wears something else, and only when that costume is the joke (the suit in 28, a knight's armour).
   `qa.py` wants at least 75 % of all people in the pictures in Pâtissier. Extras in a T-shirt get a New Era v1 Tee or a Waffle Long Sleeve, not a plain shirt.
   **The pieces rotate** (owner): `python3 tools/wardrobe.py` lists every active piece, "New In" first, the longest unworn on top. Take from the top what suits the story. A piece in one colour then rests for two episodes (`qa.py` checks it).
   **"New In" first** (owner; shop collection `latest-collection`): the piece on the product card comes from it. Older pieces only if the story really needs one, with the reason in `"not_new_in"`.
   **A new collection comes about every two and a half months** (the last one on 2026-10-13, so the next one is due). When `wardrobe.py` shows a "New In" piece as NOT BUILT, build it before the next script, exactly like the shop photo, for all formats, and use it in the next three episodes.
   Only pieces that are ACTIVE in Shopify now.
4. **German**, short, spoken, dry. No whispering, no explaining, no moral.
5. **Marked as AI-generated** wherever the platform offers it. Never TikTok's "Promotional content" label.
6. Quality never drops because of credits (see "Credits").
7. Never ask for or type passwords or API keys. A Publisher draft request is never an approval.
8. Never post to Instagram @zap.sepanta (including Trial), `personal_tiktok`, Buffer `sepanta.zap` or `thezapeffect_youtube`.
9. Never delete anything on a platform.

## The script of a `stadt` episode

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

## The script of a `nacht` episode (model: `episodes/028/episode.json`)

- **A loud one and a calm one.** Rico shouts, threatens, knows every rule and is always wrong. Kaspar never raises his voice and answers with one or two words. His word is "Passt." (at most once per episode, and only when it hits twice).
  Falk is old, very polite and says the sentence that turns everything. New people are welcome (see "A new person"), at most four per episode.
- **Starts in the middle of the fight**, on the first frame, loud, with something you can see. No hello, no explanation.
- **The clothes are why somebody is mistaken**, or the only thing somebody wants. In 28 nobody recognises the boss, because he wears a zipper and no suit.
- **The threat is silly and exact** (the kids' table, at every wedding, for ever) and is carried out at the end. No weapons, no drugs, no violence, no real gangs, and nobody is a gangster because of where he comes from.
- **Threaten, turn, callback.** Three steps up, one quiet sentence turns it (music off), the last picture is the threat come true, and the last word is one from the beginning.
- 12–20 lines, at most 11 words each, most of them under 6. 60–95 words in all, 25–40 s. `CAPITALS` for the shouted word.
- `hook.text`: two rows that stand above the picture the whole time and say what is wrong here ("Er sitzt auf dem / Stuhl vom Boss."). `next.text`: a question that makes people tag somebody.
- Title for the Publisher: `In dieser Stadt – <Titel> #Shorts`, like every episode.

## The script of a `solo` episode (model: `episodes/029/episode.json`)

- **Kaspar alone, dead serious, no emotion.** He tells how a normal thing went absurdly wrong: money, dating, family, work, gym, flat hunting, driving school. Never self-pity, never a joke voice: the calm is the joke.
- **One number or one thing gets worse, then better in the stupidest way** (400 €, 4 €, 9 €, "plus 125 percent"). Show it: the running balance or the chat on the phone (room `handy`) is a reason to stay.
- **The last words are always the same:** "Egal. Der Zipper sitzt." With the piece he really wears: "Das Tee sitzt.", "Die Jogger sitzt.", "Der Longsleeve sitzt.", "Der Quarter Zip sitzt." This sentence is our catchphrase: people shall repeat it. Never explain it, never change it, `qa.py` checks it.
- First frame: he already talks. 45–65 words, 14–26 s, sentences of 2–6 words, one picture per sentence.
- A new cinematic place every few episodes (roof at dusk is built): empty motorway at night, laundrette, snow field, petrol station, indoor pool. The sadder and bigger the place, the funnier the small problem.
- `hook.text`: the problem in two rows ("400 € auf dem Konto. / Dann kam mein Bruder."). `next.text`: tag somebody.
- Never real investment advice, no names of coins, banks, apps or people.

## Production run

1. **Setup.** `pip install --break-system-packages opencv-contrib-python-headless pillow scipy numpy`; `ffmpeg` needs `rubberband` (`ffmpeg -filters | grep rubberband`); Chrome and playwright. `git checkout main && git pull`.
2. **Slot.** TikTok posts go out every day at 06:00 and 18:00 Europe/Berlin (owner, 2026-12-31: one video every 12 hours). List the Buffer posts of channel `6add0057778b240e2fb2d11e`
   (organisation `6adcfff7812d91152e90e527`), without a `status` filter. If two or more future slots already hold a post (drafts do not count), build nothing and go to step 9.
   Otherwise take the earliest free slot at least 1 h away; the format comes from "How we find the winner and keep winning". Never post off the grid, never catch up a missed slot.
3. **Shop.** Run the Shopify query below (page size 50 in the tool's own `first` argument), save it, `python3 tools/products.py <file>`. A colour or product that is new: `python3 tools/products.py colors`, then look at its photo in `work/shop`;
   a product without a 3D version is added to `piece()` in `engine/js/people.js` (and to `tools/humans.py` and `wear()` in `engine/js/human.js` for `nacht` and `solo`) exactly like the photo.
   Then `python3 tools/wardrobe.py`: decide now who wears what.
4. **Script.** Unfinished first: a folder in `episodes/` that has no TikTok slot in the Folgen-Log is finished before anything new. Otherwise the next story of the plan. Folder `episodes/NNN` = `n` (the first one is 025; the Publisher counts on from there).
   Write `episode.json` (models: `episodes/027` for `stadt`, `028` for `nacht`, `029` for `solo`), then rewrite the text once from the top with "The script" beside you.
5. **Voices.** `account_get_usage` first. `python3 tools/voices.py plan episodes/NNN`, then per person ONE `creative_generate_speech`
   (`model_id: eleven_v4`, `generations_count: 1`, `flow_id: nujip2HBjm73AB6WjvDm`, voice id from the plan, the text exactly as printed).
   Poll `creative_get_flow_run_status` with `_save_result_to_file`, then `python3 tools/voices.py fetch episodes/NNN <file> …`. Never start a generation twice: each is charged.
   Still `pending` after 15 minutes: commit the script with all ids, log it as "wartet auf ElevenLabs", end the run. The next run picks it up.
   A person without a voice in `cast.json` gets one with `creative_list_voices` (German, fits the role) and keeps it. Tags for the narrator: `[fast, deadpan, telling a crazy story to a friend]` at the start, single ones where the mood changes.
6. **Cuts.** (`nacht`: `sheet.py episodes/NNN 7` shows everything at once.) `python3 tools/timeline.py episodes/NNN`, `node tools/render.mjs episodes/NNN --check` (nobody hidden, nobody outside the picture), `node tools/render.mjs episodes/NNN --snap mid` and `python3 tools/sheet.py episodes/NNN 7 0 21` / `7 21`: look at the sheets.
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

- `n`, `format`, `title`, `premise` (one English sentence), `hook.text` (label for the first 2.3 s: the rule in at most 24 characters, one line if there is a counter), `next.text` (end label, a question).
- `meter` (optional): `{"label", "unit", "max", "mode": "words"}` counts every word of the narrator, or `{"label", "unit", "start", "mode": "keys"}` with `"meter": value` in the cuts where it changes. `pre` = sign before the number.
- `gold`: words that turn yellow in the captions (lower case).
- `tempo` (optional): pace of the narrator for the whole episode instead of 1.12. A slow take gets 1.2–1.25; aim at about 7.5 syllables per second and 30–39 s. Sentences of the take that no beat uses are skipped.
- `takes`: exact text per person with voice tags. `outfits`: `person → fit name → {"top", "bottom"}`; a shop piece is `[product, colour]`, everything else `{"kind", "c", "c2", "tie", "short"}`
  with kind `plain stripes puffer suit shirt apron cardigan armor robe feathers` (tops) or `plain jeans skirt` (bottoms).
- `scenes`: `name → {"set", "opts": {"snow", "time": day|sunset|snow|night, "gold", "board"}, "who": {person: state}, "props": []}`. Sets: `street plaza class salon park market bedroom shop returns shelf kitchen wardrobe` (`shelf` takes `labels`, `wardrobe` also `"time": "dark"`). New places go into `engine/js/sets.js`.
- `beats` run through the takes in order: `who`, `text` (words exactly as in the take, `|` = cut), `cuts` (as many as text parts), `lead`/`tail` seconds of air, `tempo`.
- cut: `s` scene · `who` changes to the people of the scene (`null` = not in this cut) · `cam` · `talk` whose mouth moves for the narrator's words (others move by themselves) · `trans` `whip` (`dir` ±1) or `flash` · `drop: true` music off ·
  `lines` speed lines · `punch` size of the zoom hit · `shake` · `gray` · `coins` who spits a coin per word (`coinsAll` for everybody's words, `pre` = coins already flying) · `tag` `[text, colour]` small label under the captions · `props` · `popup` `{"who", "fit", "pieces", "dur"}` (`at` may be negative: the card comes with the cut before; it must be gone before a second face stands at the right) ·
  `sfx` files in `assets/sfx`, `{"name", "at", "gain"}` · `capY` moves the caption.
- person: `at` `[x, z]`, `to`, `y`/`toY`, `rot` degrees (0 looks at the camera side +z), `fit`, `face` `neutral happy smug shock sad angry love dead cold sus cry nervous sleep`, `look` `[x, y]`,
  `do` `idle stand walk run sneak talk point board shock cheer shiver give reach shrug pockets hug vibe dance sit dangle yay nope push peek dig lie snip megaphone phone wave facepalm fall carry pray crossed slam hero`
  (`dangle` sits on an edge, `yay` the same with arms up, `nope` shakes the head, `peek` looks into something, `lie` needs `"pitch": -1.5708`),
  `hold` `bag megaphone stick scissors phone bottle coin paper` (`left: true`), `hat` `headphones tophat cap beanie police crown santa towel helmet helmet_rust chicken goggles`, `hang` text on a paper tag at the chest, `sticker` text on the forehead, `ring` a swimming ring, `hood: true` (zippers), `hair`, `over` text above the head, `grow` `{"head"|"neck"|"all": [from, to]}`, `spin`, `as` (the same person twice).
- `cam`: `on` person, list of persons or `[x, y, z]` · `size` `eyes face bust half body wide` · `az`, `el` degrees, `dist` factor, `side`, `up`, `roll`, `fov`: a value or `[from, to]` · `abs: true` angles in the room instead of around the person. The head is kept below the counter by itself.
  No cut under 0.3 s: move the `|` or give the beat `lead`. With a product card (it sits at the right) use `side` 0.4–0.6 so that the person stands left. Two people: `size` `bust` or `half`, `abs: true`.
- props: `coins gold coin bench tree pine chair car lamp bottles bag table desk box heart sign door toaster toast shopbag bagview pallet laundry receipts receipt dummy count arch feather plug socket puddle rack` and `{"prop": "piece", "piece": [product, colour]}` for a piece on its own; `at`, `to`, `rot`, `scale`, `spin`, `bob`, `pop`.

A new action, face, prop or place is a few lines in `engine/js/`. Add it when a story needs it, never bend a story around what exists. Every episode should have one picture nobody has seen before.

New sound: `creative_generate_in_flow`, `node_type: sfx`, `model_id: eleven_text_to_sound_v3` (8 credits), file into `assets/sfx`.

### Fields of a `nacht` or `solo` episode

`"format": "nacht"` or `"solo"`. `beats`, `takes`, `popup`, `sfx`, `drop`, `trans: "flash"`, `punch`, `shake`, `gray` as above. Metres, not blocks.

- `outfits`: `person → fit name → {"top", "bottom", "shoes"}`. A shop piece is `[product, colour]` (built: everything in "New In" except the two camo colours: New Era v1 Boxy Zipper, New Era v1 Tee, Basic Quarter Zip, Basic Waffle Long Sleeve Tee, New Era v1 Open Leg Jogger; also Basic Zipper and Script Open Leg Jogger). `"chain": true` adds a gold chain (tee only). Everything else: tops `{"kind": "suit", "c", "tie", "stripe", "square", "shirt"}`, `{"kind": "leather", "c", "chain"}`, `{"kind": "plain", "c"}`, bottoms `{"c"}`, `shoes` a colour for leather shoes (without it: white sneakers).
- rooms (`scenes.<name>.set`): `hinterzimmer` (green walls, red armchair at `[0, -1.25]`, door on the right wall at z 0.2, walls at x ±3, z −2.6 and 3.3: the camera must stay inside), `fest` (kids' table at `[0, 0]`, tiny chair at `[0, -0.62]`), `dach` (roof above the clouds at dusk, parapet at z −1.6, stand at `[0, -0.95]`), `handy` (close-up of a phone, no people; the cut says what is on it: `"screen": {"title", "from", "to", "unit"}` a balance that runs, or `{"chat": name, "msg": "TWO\nROWS"}`; camera as in 029). New rooms go into `ROOMS` in `engine/js/nacht.js`; one new room or prop per episode keeps it fresh.
- person: `at` `[x, z]`, `to` with `walk: true`, `rot` (0 looks at +z), `do` or `armL`/`armR`: `hang pockets rest cross spread point chest behind up fist table head knees door phone` · `sit` height of the seat (armchair 0.44, kids' chair 0.28), `kneeUp`, `open` · `face` `neutral calm bored angry shout shock fear smug cold sad happy sus` · `head` (turn), `nod`, `tilt`, `lean`, `turn` degrees · `look` `[x, y]` eyes · `shrug` · `energy` 0–1 how much he moves while talking.
- cam: `on` person, list or `[x, y, z]` · `size` `eyes face bust half body wide` · `az el dist side up fov roll` as value or `[from, to]` (always give `dist` a small push, a dead still picture fails the check) · `abs: true` · `key: -1` puts the light on the other side.
- Everything that matters stays above y = 1550: below it the apps put their own text.

**A new person or a new piece of clothing:** describe him in `PEOPLE` in `tools/humans.py`, run it (the head of the file says how to get the free MakeHuman data), add him to `cast.json` with `"human"`, a voice and `"brand"`. Look at him from the front, the side and the back before you use him. A new piece of clothing is a few lines in `person()` and in `wear()` in `engine/js/human.js`, exactly like the shop photo.

## Publisher (Instagram Reel, Trial Reel, YouTube Short)

It holds one episode per Berlin day (18:00) and accepts only today or tomorrow. TikTok gets two a day, so Instagram and YouTube get **the episode of the 18:00 slot**, the same file on the same day. The 06:00 episode stays on TikTok until the Publisher takes a second slot; never catch up.

1. `publisher_series_status` for today and tomorrow. Free day: stage the episode that TikTok gets at 18:00 on that day.
2. `publisher_series_caption({day})`, then `publisher_series_reserve` with `series: "immer-am-kochen"` (internal name only), `episode` = `n`, the exact caption it returned, size, sha256, width, height, duration of the mp4, and
   `title` = `In dieser Stadt – <Titel> #Shorts` (confirmed by the owner on 2026-12-26, accepted by the Publisher for episode 25 and up). Never reserve one of these episodes under the old name "Der Pâtissier – Regel …".
   Refused all the same: reserve nothing, write the exact error into the Folgen-Log, tell the owner, go on with TikTok.
3. PUT the file to `upload.url` with the header `X-Series-Upload: <grant>`. The grant is a secret: never in Git, docs, chat or logs.
4. The 18:07 task delivers. Episodes with number 24 or lower belong to the old series and are never delivered or staged again.

## Credits (ElevenLabs, 40,000 per month, renewal around the 9th)

An episode costs about 400 (voices) plus 8 per new sound, so two a day are about 25,000 a month. Pictures and music cost nothing. Not enough credits: no worse voice or model. Commit the script, log it as "wartet auf Credits", tell the owner the missing amount and the subscription page.

## Weekly review (Writers Room, Wednesday and Sunday)

Per episode after 48 h, per format: views, average watch time in seconds and in % of the length, shares, comments. Targets: at least 35 % watched, 5 shares per 1,000 views, 1,500 views. Then decide by "How we find the winner and keep winning".
Look at rule, first picture, length and kind of story (love, family, money, school, absurd body). Do more of what the best two have in common. One change per review, written into the bible with the number it should move.
Three episodes in a row under 6 s: change the first three seconds first.

## Files

`cast.json` people, voices, looks · `engine/` the 3D town (three.js r169: `core.js` geometry, `people.js` figures and clothes, `sets.js` places and props, `main.js` camera, captions, counter; night: `nacht.js` rooms, camera, subtitles, `human.js` figures, `humans/` their finished bodies) ·
`assets/` theme, sounds, logos, measured shop colours · `tools/` products, voices, timeline, beat, audio, render, sheet, qa, wardrobe (what to wear next), build, humans (only for new people and clothes) · `episodes/NNN/` episode.json, timeline.json, vo. mp4, qa and snaps are not committed.

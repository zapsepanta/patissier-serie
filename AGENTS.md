# Der Pâtissier: runbook

A German short-video series for the streetwear brand Pâtissier (patissierclo.com). It replaced "Always cooking" on 2026-12-22
(old code and episodes: commit `57a2f44` in the history of main; never bring its characters, look, voices or format back).

One man owns the city. Nobody has ever seen his face. He speaks only in icing, on cakes. Everybody lives by his rules.
Every episode is ONE of his rules, told by Nino, 20, the new one. It feels like a gangster story and always ends in pastry.

The story state (rules told, rules planned, running jokes, episode log, numbers) is in the **Serienbibel**, a Claude Doc:
project `3be29246-a264-40cb-bcb1-10cd53c23cd0`, tab body `93f6cd85-790b`. Read it before writing. This file is the procedure.

## Why it looks like this (research, 2026-12-22)

"Always cooking" was watched for 3.7 s of 61 s (6 %, medians of 17 episodes) and got 0–1 shares per episode. The owner's clips with real people
in the same weeks: 7.1 s of 14 s (49 %), 4–51 shares. Every point below fixes one cause. Do not undo them.

| Cause in the old series | Rule now |
|---|---|
| Blocky figures, stiff faces, brown pictures, black bars | Drawn frames with real faces, big and well lit, full screen |
| Openings on an oven or a house | Frame 1: a face, the rule as text, and the voice already talking |
| 48–73 s, story needs earlier episodes | 24–36 s, one rule, one hero, one twist, works alone |
| 18–20 mini takes from 3–6 speakers, sounded glued together | Nino speaks his whole part in ONE take and carries at least 70 % |
| Whole scenes of people standing and talking | A new picture every 1–1.4 s; the picture shows what the sentence says |
| Nothing to answer, 0–1 comments | The end label on screen asks a question people can answer in one word |
| 2 s black end card | No end card. The last sentence leads back into the first one, the video loops |

Closest working models: Children of Khan / Luca Maxim (streetwear brand, PS2 cutscene look, dry narrator, recurring legends) and
the "in this town" format (one rule, one hero, a payoff). We take the format, never their characters, wording, music or politics.

## Rules that always hold

1. **No drugs, no weapons, ever**, and no violence, no threats that come true. Every dark hint resolves into pastry.
2. **The Pâtissier's face is never shown** and he never speaks. Allowed: white glove, silhouette with chef's hat in the lit top window,
   black box with gold ribbon, icing on a cake. He writes in EVERY episode, in at most seven words.
3. **Clothes:** only pieces that are ACTIVE in Shopify now, newest drops first. Only people with `"brand": true` in `cast.json` wear Pâtissier.
   Kommissar Halber and the Copycats never do; the Copycats wear PATTISIER fakes. Exactly one outfit popup per episode, at the moment the clothes matter.
   Nobody praises the clothes. The jacket is what you get when you belong.
4. **German**, spoken, short, dry. No whispering, no memes, no internet catchphrases, no "POV", nothing made for little kids. Audience 13–26.
5. **Marked as AI-generated** on every platform that offers it. Never TikTok's "Promotional content" label.
6. Quality never drops because of credits (see "Credits").
7. Never ask for or type passwords or API keys. A Publisher draft request is never an approval.
8. Never post to Instagram @zap.sepanta (including Trial), `personal_tiktok`, Buffer `sepanta.zap` or `thezapeffect_youtube`.

## The script

- **First sentence = the rule.** "Regel Nummer <n>: <rule>." At most ten words after the colon, present tense, "du". A viewer who hears only this sentence must want to know why.
- **Then it escalates** in three short steps, each one a picture: what Nino does, how the city reacts, what gets worse. Concrete things only (a dog sits down, a street is closed).
- **At 55–70 %** the cake. Music off, flash, he writes. The words must be a surprise that explains the rule, not a repetition of it.
- **After the twist** a beat with a second person (Ferro says one word), then what changed for Nino.
- **Last sentence** ends so that the first one can follow again (video loops).
- The end label (`next`) asks a question about the viewer: "Hättest du geguckt?" It must be answerable in one word.
- 65–95 words for Nino, 0–12 for the others. One main clause per sentence. Read it aloud as a 17-year-old: every sentence that explains, moralises or tries to be funny goes out.
- One new running detail per episode is enough. A person who appears for the first time gets half a sentence.
- Check it against the last five episodes in the bible: other place, other reason for the cake, other shape of twist.

## Production run

1. **Setup.** `pip install --break-system-packages onnxruntime opencv-contrib-python-headless pillow scipy numpy`; `ffmpeg` needs `rubberband`
   (`ffmpeg -filters | grep rubberband`). `git checkout main && git pull`.
2. **Slot.** TikTok posts go out on a fixed grid: 2026-12-12T17:00:00Z + k × 16 h. List the Buffer posts of channel `6add0057778b240e2fb2d11e`
   (organisation `6adcfff7812d91152e90e527`), without a `status` filter: it can return an empty list. If two or more future slots already hold a post, build nothing and go to step 9.
   Otherwise take the earliest free slot at least 1 h away. Never post off the grid, never catch up a missed slot.
3. **Shop.** Run the Shopify query below (page size 50 in the tool's own `first` argument), save it, `python3 -I tools/products.py <file> work/products.json`.
4. **Script.** Unfinished first: if a folder `episodes/NNN` has no TikTok slot in the Folgen-Log, finish that rule and start no new one. Ids of generations that were already started
   are in its last commit message or in the bible; fetch those, never start them again. Otherwise: next rule from the bible's plan. Folder `episodes/NNN` with NNN = rule number, `n` = rule + 19 (the Publisher already used 1–19).
   Write premise, takes, beats. Then rewrite it once from the top with "The script" beside you.
5. **Voices.** `account_get_usage` first. `python3 tools/voices.py plan episodes/NNN`, then per person ONE `creative_generate_speech`
   (`model_id: eleven_v4`, `generations_count: 1`, `flow_id: OwHNf5YlXIgSSUVy0Zwh`, voice id from the plan, the text exactly as printed).
   Poll `creative_get_flow_run_status` with `_save_result_to_file`, then `python3 tools/voices.py fetch episodes/NNN <file> …`. Never start a generation twice: each is charged.
   Still `pending` after 15 minutes: read https://status.elevenlabs.io/united-states. During an incident do not poll for hours: commit the script with all session ids and flow ids,
   log the rule as "wartet auf ElevenLabs" with the slot it was meant for, and end the run. The next run picks it up. After `failed`, compare `account_get_usage` with the value before and start that one generation once more.
   Tags: `[dry, deadpan]` at the start, `[pause]` around the twist, `[nervous]` where he is. Nothing else for Nino.
6. **Pictures.** Two sheets of eight frames while the 50 % image discount lasts (`mcp_promotion.image_left` in `account_get_usage`), afterwards one sheet plus `assets/library`. See "Storyboard sheet".
   Download, look at it, then `python3 tools/prep.py --split sheet.png episodes/NNN/frames <name1> … <name8>` and `python3 tools/prep.py episodes/NNN` (24 s per frame, cached; prints the faces with their index).
   A frame with a wrong face, six fingers in close-up or a misspelt word is not used.
   Real district, street or brand names and garbled signs in a frame are painted over before `prep.py` (`cv2.inpaint`, then the new word). The bus stop is "Nordstadt", the Copycats' corner "Sonnenring".
   **Clothes** (owner, 2026-12-22: "viel cleaner, grafisch richtiger"): the picture model always gets blue, fabric and logos wrong. For EVERY frame with a brand garment write an entry in
   `episodes/NNN/wear.json` (format: top of `tools/wear.py`, model: `episodes/001/wear.json`), then `python3 tools/wear.py check episodes/NNN` and look at `qa/wear.jpg` beside the shop photo until nothing is wrong:
   exact shop colour, even fabric, no dirt, no trace of the invented print, the real P and the real word mark at the size and place they have on the product, clean edges. The build uses it by itself.
   New Era v1: P on the left chest and the left thigh, word mark on the right sleeve and the right leg. Script Zipper: only the word mark on the left chest. A piece with another print: cut its print from the shop photo into `assets/art` first.
   New colour in the shop: `python3 tools/wear.py colors`.
   Flour or dirt all over a garment is no reason to draw the frame again: outline the garment with `and`, set `dust` (model: `ferro_close` in `episodes/002/wear.json`).
   Library frames have their own `assets/library/wear.json`.
7. **Build.** `tools/build.sh episodes/NNN` (3 min) until it prints `OK`. Never loosen `qa.py` to get an episode through.
   Then LOOK: `qa/sheet.jpg`, and `python3 tools/render.py episodes/NNN --snap <t>,<t>,…` for the first and last moment of every cut.
   Every cut shows its subject at once; no face is covered by a label, a caption or the popup; mouths of speakers move and look like mouths; the cake text is spelt correctly.
   Fix and rebuild until nothing is left to fix.
8. **TikTok** through Buffer (caption: see below): `upload_asset` (file name, exact size), `curl --fail-with-body -X PUT --data-binary "@<mp4>" "<url>"`, `list_assets` until ready,
   `create_post` with `schedulingType: automatic`, `mode: customScheduled`, `dueAt` = the slot, `text` = the caption from `publisher_series_caption({day})` for the Berlin day of the slot, exactly as returned,
   `metadata.tiktok: {isAiGenerated: true, isBrandOrganic: false, isBrandedContent: false}`. Under 100 MB.
9. **Instagram and YouTube**: see "Publisher".
10. **Commit** `episodes/NNN` and any tool fixes, `git -c push.negotiate=true push origin main`.
11. **Bible:** add the row to the Folgen-Log (rule, title, cake text, TikTok time and post id, Publisher day and state, outfits, credits used) and set the rule to "erzählt" in the plan. Fewer than six planned rules left: add new ones.

### Caption (owner's decision, 2026-12-22)

Every episode on every platform carries exactly the text of the owner's `caption.txt` (Google Drive, "Trial Reels - Automation"). The Publisher mirrors that file:
`publisher_series_caption({day})` returns it. Read it fresh for every post, change nothing, add nothing. If it reports the mirror as missing or stale, do not post with an old or own text: log it and tell the owner.

### Shopify query

```graphql
query($first:Int!,$after:String){ products(first:$first, after:$after, query:"status:active", sortKey:CREATED_AT, reverse:true){
  nodes{ title handle createdAt collections(first:5){nodes{handle}}
    variants(first:50){nodes{ selectedOptions{name value} media(first:1){nodes{preview{image{url}}}} }} }
  pageInfo{hasNextPage endCursor} } }
```

## Storyboard sheet

`creative_generate_image` with `flow_id: XcEx5ZtUo4kCk5NNyy9h`, `model_id: gpt-image-2.5-sunburst`, `generations_count: 1`,
`connect_from: ["kihfIAEkior6pgeeT5S8"]` (the cast line-up with the real clothes, `assets/cast.jpg`; the ONLY reference: each further one costs about 243 credits; never the old line-up `8mktPEhZIFBM86mdYnR2`),
`model_parameters: {"quality": "medium", "custom_width": 3024, "custom_height": 2688}` and no `aspect_ratio`.
If a piece of clothing or a person is not on the line-up (`assets/cast.jpg`), describe it exactly and add the shop photo as a second reference for that one sheet.

Prompt = this opening, then the look, then the eight panels:

> A contact sheet of eight separate cutscene stills from a fictional 2004 console crime game, arranged in an exact grid: 4 columns, 2 rows, equal panels, each panel a vertical 9:16 frame,
> separated by thin straight black gutters. No panel numbers, no captions, no HUD, no watermark. Use the characters from the reference sheet with exactly the same faces, proportions and clothes.
>
> Look: real-time graphics of an early-2000s console, low-polygon models with photo-sourced low-resolution textures, baked lighting, hazy fog, warm orange and teal, light bloom.
> Faces large and well lit, clear emotion. A German city of concrete apartment blocks. Subject in the middle two thirds of each frame, free space above the heads.
>
> Panel 1: …

- Panel 1 is the hook: one face, close, looking into the camera, holding or facing the thing the rule is about.
- Mix sizes: three close faces, two people in action, one wide city picture, one object, one cake from above. Vary the light: at least two bright frames.
- The cake panel: "seen straight from above, white icing, dark brown handwritten icing text in two lines that reads exactly: …". Its frame needs plain icing around the words.
- Nobody's mouth is open unless he speaks there. People who speak: mouth closed or slightly open, face to the camera.
- Clothes get their own paragraph between look and panels, word for word:
  "CLOTHES, the most important thing in every panel: brand-new, spotless streetwear exactly as on the reference sheet. Plain even heavy fleece in one clean solid colour, smooth soft folds, sharp seams,
  boxy cut with dropped shoulders. No dirt, no dust, no flour on the clothes, no stains, no fading, no denim look, no texture noise. The young man's blue is a muted petrol blue, not royal blue.
  The white prints are thin, crisp and exactly as on the reference sheet."
  Flour, rain and dirt belong to the floor, the air and faces, never to a Pâtissier piece. `tools/wear.py` then puts the exact colour and the real prints on.
- Never write "GTA", a brand or a real person's name into a prompt.
- With the line-up as reference, "customers", "passers-by" or any other crowd turn into the cast (two Ninos, Ferro in the back row). Draw crowd panels in a second call without a reference: two panels, `custom_width` 1520, `custom_height` 1344, 55 credits.
  Everything without the cast (streets, cars, food, crowds, the dog, the cake) is cheaper and just as good without a reference: eight panels 125 credits, four panels in one row (`custom_width` 3024, `custom_height` 1344) 46 credits, with the discount. Only panels with a cast face need the line-up (247).

Frames that can be used again (tower, glove, box, Ferro at the car, Vesna smiling) go to `assets/library`. Reused frames get another crop than last time.

## episode.json

Model: `episodes/001/episode.json`. `takes` = exact text per person. `beats` run through the takes in order:

- beat: `who` + `text` (words exactly as in the take, `|` = cut), `cuts` (as many as text parts), `lead` (silence before, s), `tail` (after, 0.14), `gain`, `tempo`.
  A beat without `who` is a silent moment; its cuts need `dur`.
- cut: `f` frame name · `cam`: `from`/`to` `[x, y, zoom]` (centre in the frame 0–1, zoom 1 = whole frame), `ease` `linear|out|snap`, `par` `[x, y]` parallax in px (default 26; people move in front of the background, `"flat": true` switches that off) ·
  `trans` `whip` (`dir` ±1) `|flash|doors`, `out: whip` · `shake` 0–1 · `walk` steps per second for people coming towards us ·
  `talk` who moves the mouth, `mouth` face index, `lip` mouth line lower (0.012 of the face), `jaw` strength, `teeth: true` if the mouth is open in the picture ·
  `faces` indices that may sway and blink (`[]` = none; switch off dogs and silhouettes), `noblink` (glasses) ·
  `spin`: `[x, y, rx, ry, speed]` something round turns on its axis (a doner, a cone of dough) ·
  `fx`: `dust`, `flour`, `fog`, `rain`, `flicker`, `{"name":"police","x","y"}`, `{"name":"glow","x","y","r","from","to","at_s"}` ·
  `sfx`: files in `assets/sfx`, or `{"name","at","gain"}` · `drop: true` music off ·
  `write`: `{"text", "lines": [[x0,y0,x1,y1] per line], "words": [words per line]}` icing that appears with the voice (the same block on an earlier cut shows the cake still empty) ·
  `popup: ["nino"]` with `unlock: true` for "AUSRÜSTUNG ERHALTEN", `shows` keeps it over the following cuts: leave free sky at the top right.
- If the last sentence stays open for the loop ("sagen wir nur:"), record the first words of the rule after it in the same take and leave them out of the beats: the voice then stays up.
- `hook` label for the first 3 s (`y` moves it down when it covers a chin, `t1` ends it earlier), `next` label for the last 1.4 s, `premise`, `outfits`.

New sound: `creative_generate_in_flow`, `node_type: sfx`, `model_id: eleven_text_to_sound_v3` (8 credits), file into `assets/sfx`.

## Publisher (Instagram Reel, Trial Reel, YouTube Short)

It holds one episode per Berlin day (18:00) and accepts only today or tomorrow. Episodes go out in order, one per day, so it runs behind TikTok.

1. `publisher_series_status` for today and tomorrow. Free day: stage the oldest episode of THIS series that is not staged yet (rebuild with `tools/build.sh` if the mp4 is missing; no credits needed).
2. `publisher_series_caption({day})`, then `publisher_series_reserve` with `series: "immer-am-kochen"` (internal name only), `episode` = `n`, `title` `Der Pâtissier – Regel <rule>: <Titel> #Shorts`,
   the exact caption it returned, and size, sha256, width, height, duration of the finished mp4. The caption source is the owner's `caption.txt`; nobody else can change it. Max 90 MiB.
3. PUT the file to `upload.url` with the header `X-Series-Upload: <grant>`. The grant is a secret: never in Git, docs, chat or logs.
4. The title is accepted since 2026-12-23. If the server refuses it again, do not fall back to "Always cooking": log it and tell the owner that Jay has to allow it.
5. The 18:07 task delivers. Episodes with number 19 or lower belong to the old series and are never delivered or staged again.

## Credits (ElevenLabs, 40,000 per month, renewal around the 9th)

An episode costs about 420 (voices) + 250–500 (sheets) + 0–30 (sounds). Budget: remaining credits ÷ episodes until the renewal, at most 850 on average.
Not enough: do not take a worse voice, model or fewer cuts. Commit the script, log it as "wartet auf Credits", tell the owner the missing amount and the subscription page. The next run finishes it first.

## Weekly review (Writers Room)

Compare per episode: average watch time in seconds and in % of the length, shares, comments, views. Targets for the first ten rules: ≥ 9 s average watch time (≥ 30 %) and ≥ 5 shares.
One change per week, written into the bible with the number it should move. If three rules in a row stay under 6 s, change the hook first (frame 1, first sentence), then the length, never the cast.

## Files

`cast.json` people, voices, looks · `assets/` theme (92 BPM, made for this series), sounds, library, fonts, models, `cast.jpg` · `tools/` products, voices, prep, timeline, audio, render, qa, build ·
`episodes/NNN/` episode.json, timeline.json, frames, vo. mp4, wav, qa and snaps are not committed.

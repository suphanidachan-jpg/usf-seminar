# AGENTS.md

Sales page for Chana Consultant's USF seminar (24 Jan 2570). Each page is pasted into Solid/GoHighLevel as one Custom HTML element. README.md covers the backend, Stripe, the thank-you page and the live page's settings.

## Versions

The person picks a version by name. Match what they say to a row:

| Version | They may say | Source | Look |
|---|---|---|---|
| Original | เดิม, original | `src/salespage.html` | The first page. No longer on webinar.chanaconsultant.com |
| A · Stage | A, เวที, stage, dark, สีเข้ม, ตัวจริง, live | `src/variants/a-stage.html` | **The page in production** (seen live in the Dec 2026 review). Dark navy. Hero is the standing-ovation clip under a spotlight. The equation lights term by term on scroll. 15-year rail, lesson carousel |
| B · Archive | B, บันทึก, archive, timeline, สีสว่าง | `src/variants/b-archive.html` | Light warm. Stacked B&W prints that shuffle. Scroll-filled vertical timeline. Offer styled as a seat ticket |
| C · Equation | C, สมการ, equation | `src/variants/c-equation.html` | Light blue-grey. Giant clickable Goal + Habits + Time × Sales. Ticking a pain lights its term. 4-pillar tabs, lessons marquee |

If the request does not name a version, ask which one, offering these four rows.

## Preview a version

1. Run `python build/assemble.py` (`python3` on macOS). It uses the standard library only and rebuilds every page. Done when it prints one `OK ->` line per page, including `dist/variants/<name>-paste.txt` with `videos=3`.
2. Open `dist/preview/<name>.html` in a browser, e.g. `dist/preview/b-archive.html`.

The live page has no preview file. Its paste file is a fragment with no charset, so opened directly its Thai text shows garbled. View it on the live site instead.

## Put a version live

The person does the paste. The agent's part ends when it hands over the file path.

1. Build as above.
2. Hand over `dist/variants/<name>-paste.txt` (or `dist/salespage-paste.txt` for the live page). The person copies the whole file into the USF page's Custom HTML element in Solid, then clicks Save and Publish.

Variant paste files are 2–2.7 MB because the clips are embedded. Solid's size limit for one element is untested. If Solid refuses the paste or cuts it short, report that to the person. Hosting the clips elsewhere is their decision.

## Editing a variant

- `src/variants/_data.js` holds the text shared by A, B and C: pains, who it is for, FAQ, lessons and the 15-year story. Headlines and section copy live in each variant's own HTML.
- Files starting with `_` are shared partials, pulled in by `<!--@include _x.html-->` or `/*@include _x.js*/`. An edit there changes all three variants.
- The `<!--@media …-->` line at the top of each variant lists its keys. The build embeds `assets/<key>.jpg` and `assets/clips/<key>.mp4` as base64.
- CSS is scoped under `.usf.va`, `.usf.vb` or `.usf.vc`, so it stays inside the Solid element.
- Scroll reveals use `data-r` (`rise`, `mask`, `wipe`, `fade`, `stagger`). `seen()` in `_core.js` checks element rects, because elements hidden by clip-path report zero intersection to IntersectionObserver. Put new reveals on `data-r`.
- Thai phrases that must not break mid-word go in `<span class="ph">`.
- A paste file is current only after a build. Rebuild and reopen the preview after every edit.

## Payment settings live in two places

`USF_ENDPOINT`, `USF_LINE`, `USF_PRICE` and `USF_CODES` are defined in both `src/salespage.html` and `src/variants/_core.js`, with identical values. Change both in the same edit, then rebuild. Free codes must also match `FREE_CODES` in `src/USF_AppsScript.gs`.

Exception: the 5,950 `special` tier is only in `_core.js`. The original page still asks for VAT links, and none exist at 5,950. A code mapped to a tier whose Stripe link is empty is refused with an inline error, so a code can be added before its link without sending anyone to a broken checkout.

## What the variants added

- `src/salespage.html`, `src/thankyou.html`, the Apps Script and their paste files are unchanged. `dist/salespage-paste.txt` still builds byte-identical.
- `build/assemble.py` now also builds every `src/variants/[!_]*.html` into `dist/variants/<name>-paste.txt` and `dist/preview/<name>.html`. `dist/preview/` is git-ignored, and the build recreates it.
- New B&W pictures in `assets/`, from Chana's own photos:
  - `dinner1`, `dinner2`: dinner with Brian Tracy
  - `books`: the co-written book
  - `stage`: Chana on stage with Brian Tracy on screen
  - `broadcast`: the 2020 Unstoppable Virtual Live Summit
- New clips in `assets/clips/`, each cut to its key moment from Chana's footage:
  - `arrival.mp4`: the room stands and applauds as Brian Tracy enters. Source `818696649.359763.mp4`, 10.0–22.4 s, muted.
  - `handover.mp4`: Chana opens the stage and hands over to Brian Tracy. Source `818696649.500962.mp4`, 21.4–26.8 s, muted.
  - `message.mp4`: Brian Tracy's message, with sound, full 16:9 frame. The source's own Thai subtitles and yellow captions are burned in, including its "TO ACHIVE ANY GOAL" typo; showing his body means keeping them, so the page adds no caption of its own. Source `818696650.415090.mp4`, 9.62–15.85 s.

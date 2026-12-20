# NATA viewer performance report, December 2026

Before and after numbers for the viewer work of 2026-12-20: a preparation window that leans the way the user steps,
RAW previews prepared ahead, stale work skipped, previews let go outside the window, and small thumbnails in the grid.
**Before** is commit `012bcd0`, **after** is the commit that adds this report. Raw results are in
[`docs/perf-2026-12/`](perf-2026-12/); the benchmark is [`scripts/bench/`](../scripts/bench/).

## What was asked, and what became of it

| # | Idea | Result |
|---|---|---|
| 1 | Viewport tiling while zoomed at 100% | **Not built, measured first.** Cropping a 1280 x 800 tile out of a 24 MP photo with `createImageBitmap(file, x, y, w, h)` took 65 ms per tile (decoding the whole photo takes 72 ms; the browser decodes the entire JPEG to cut a tile) and saves 85 MB of decoded memory only if the whole photo is not also kept. The current zoom (CSS transform on the `<img>`) already pans at 16.7 ms frames with no long task and flat memory (PSS 880 MB before and during zoom and pan). A tile would trade a 65 ms wait on every pan for 85 MB. Not worth it. |
| 2 | Asymmetric, direction-aware window | **Done.** `[current, +1, -1, +2, +3]` forward, `[current, -1, +1, -2, -3]` after two steps back in a row (`core/session/window.ts`). Used by the image warm-up, the metadata reader and the RAW preload. Big photos (12 MP and up) look one ahead only: see the finding below. |
| 3 | Embedded JPEG vs RAW decode | **Done.** Neighbouring RAW photos get their embedded preview only, one at a time; the slow libraw decode runs only after 250 ms on a photo whose embedded preview is not sharp, or when the user zooms past 1x. |
| 4 | Priority queue, stale work skipped | **Done.** Every move of the current photo bumps `navEpoch`; work for an older photo is skipped before it starts (metadata, RAW, image warm-up), most urgent first. A started decode cannot be cancelled by the browser. |
| 5 | Strict memory release, thumbnail fallback | **Done, with little measured effect on memory.** Preview URLs and RAW previews outside the window (and the filmstrip cells next to it) are revoked (live object URLs over 500 steps: 400 before, 28 after); the grid shows 480 px JPEG thumbnails; after a far jump the target's thumbnail stands in for the previous photo. Browser memory (PSS) did not change in the single view; see the findings. |

Also done in the same pass: titles and captions on the filter menu, a title on the label colour picker, tooltips on every
flag, star and label.

## Method and limits

- **Tool:** a real Google Chrome 159, headless (software GL, no GPU), driven by Playwright over the DevTools protocol, on a
  12-core Linux desktop. The same scenarios ran against two production builds served side by side. Each scenario ran 3 times
  (CPU throttle 1x) and the table shows the median; a 4x CPU throttle ran once (jpeg24 and RAW scenarios).
- **Not done:** the Galaxy Note10 (the wireless adb connection did not answer during this session) and the DevTools MCP
  (it failed to connect). The phone numbers are the open item.
- **Data:** 130 JPEGs of 24 MP (6000 x 4000, about 0.8 MB each, from 8 distinct pictures), 600 JPEGs of 6 MP, and 45 real
  Canon CR2 files (26 MB each) from the Bookparty folder. All in the browser's private file system (OPFS).
- **Scenarios:** *forward* and *backward*: arrow key every 150 ms for 40 photos (RAW: every 700 ms for 30, since a RAW takes
  about two seconds to open); *paced*: 30 photos every 500 ms (real sorting pace); *jump*: click photo 10, 15 and 120 in the
  filmstrip (RAW: 10, 15, 40); *zoom*: 12 wheel steps to 5x then a 40-step drag; *grid*: scroll 12 pages of the grid;
  *steps500*: rate the photo (a catalog write) and advance, 500 times.
- **Metrics:** *time to show* from the key or click until the photo's own `<img>` is opaque and decoded (the page records both
  inside the page clock); *wasted decodes* are decodes of photos that were never shown; *PSS* is the proportional set size of
  all processes of that browser (shared pages counted once), sampled every 250 ms; *RAW embedded-preview decodes* are the
  `createImageBitmap` calls, which in the grid scenario and the 500-step scenario are also the thumbnail calls; *write time*
  is each `close()` of a file the app wrote (catalog and database). All timings are in the page; the machine was otherwise
  idle (the benchmark runs under the test lock).
- PSS includes the whole headless browser (about 460 MB idle), so a 10 MB change is invisible in it. The JS heap is shown
  too. Over 500 steps PSS grows by about 250 MB in both builds and then levels off: it is browser-internal caches, not the
  object URLs we hold (live object URLs after 500 steps: 400 before, 28 after, flat from the first step; PSS did not follow).

To repeat it: build the two commits into two folders, serve each with `vite preview --outDir dist --port N`, then run
`BENCH_URL=http://localhost:N BENCH_LABEL=baseline-r1 BENCH_OUT=<dir> bunx playwright test -c scripts/bench/bench.config.ts`
(`BENCH_CPU=4` for the throttled pass, `BENCH_ONLY=a,b` to pick scenarios, `BENCH_RAW_DIR` for the CR2 folder) and join the
runs with `BEFORE=baseline AFTER=after bun scripts/bench/report.ts <dir>`. `scripts/bench/tiling-probe.ts` is the tile probe.

## Findings worth knowing

1. **RAW: much faster.** Stepping through RAW photos at a sorting pace: median time to show 304 ms to 51 ms (-83%), p95
   650 to 115 ms (-82%); with the CPU slowed 4x, 4,097 to 336 ms (-92%). The cost: more embedded-preview extractions in the
   background (each reads the file and cuts the JPEG out of it): the memory peak is +8% (forward) and +11% (jump) in two of the
   three RAW scenarios and unchanged in the third; the end value is -3% and -13% in those two and +10% in the backward run.
2. **24 MP JPEG: the same, except going back and jumping.** Backward flick -13% (p95 -12%), jump -11% (p95 -24%), flick at
   4x CPU -20% (p95 -25%, long tasks 8 to 1). Forward flick at 1x +10% median (+4% p95) and the paced runs +5% and +11%
   median, p95 +14% and +60%: small, inside what three repeats can show, but not an improvement; the paced-backward p95
   (128 to 205 ms) is the one number I would look at again on a phone.
3. **6 MP JPEG: fewer decodes.** 500 steps: 1,500 image decodes down to 1,001 (-33%) because a photo that stays in the
   window is decoded once, and median time to show -12%.
4. **A longer look-ahead hurts big photos.** The first version looked three ahead for every photo: 24 MP photos got slower
   (forward flick median +25%, paced +78%, jump +57%). A decoded 24 MP photo is about 96 MB and Chrome keeps little decoded
   image data, so extra decodes fight the one the user is waiting for. Photos of 12 MP and up now look one ahead, as before;
   smaller photos and RAW previews use the full window. Likewise, making thumbnails for the filmstrip while stepping slowed the
   viewer by up to 98%, so the filmstrip shares the viewer's URL (one decode for both) and only the grid makes thumbnails.
5. **Thumbnails in the grid: no clear memory win.** Scrolling 12 pages of 24 MP photos: PSS at the end -3% and peak +12%,
   and about 11 s of background decoding (120 thumbnails at about 100 ms: the browser decodes the whole photo to shrink it).
   Run-to-run spread in this scenario was larger than the effect (an earlier run showed -22% at the end). They are kept
   because the far-jump stand-in needs them, but they are the first thing to remove if the phone shows no gain.
6. **Writes did not change.** Catalog write median 0.6 to 0.7 ms in both builds (999 writes in the 500-step scenario).

## Results

Each table: median of the repeats, change = (after - before) / before. For time, decodes, long tasks and memory, lower is
better. A "-" means the metric was not measured or was zero in both.

## CPU throttle 1x

### jpeg24-forward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 106.1 | 116.4 | +10% | lower is better |
| Time to show a photo, p95 (ms) | 133.7 | 139.1 | +4% |  |
| Steps whose photo was never shown | 1 | 0 | -100% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 3045.6 | 2923.4 | -4% |  |
| Wasted decodes (photo never shown) | 5 | 2 | -60% |  |
| Wasted decode time (ms) | 270.2 | 87.9 | -67% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 52 | 52 | 0% |  |
| Object URLs revoked | 0 | 24 | - |  |
| Object URLs, peak active | 52 | 28 | -46% |  |
| Browser memory (PSS), peak (MB) | 981.1 | 983 | +0% | all browser processes |
| Browser memory (PSS), average (MB) | 958.8 | 960.9 | +0% |  |
| Browser memory (PSS), end (MB) | 977 | 982.5 | +1% |  |
| JS heap, peak (MB) | 23.2 | 23.3 | +0% |  |
| JS heap, end (MB) | 22.5 | 18.2 | -19% |  |

### jpeg24-backward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 120.3 | 105.1 | -13% | lower is better |
| Time to show a photo, p95 (ms) | 187.9 | 166 | -12% |  |
| Steps whose photo was never shown | 10 | 10 | 0% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 10356.2 | 10175.3 | -2% |  |
| Wasted decodes (photo never shown) | 31 | 32 | +3% |  |
| Wasted decode time (ms) | 4089.4 | 3408.6 | -17% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 2 | 0 | -100% |  |
| Object URLs created | 72 | 107 | +49% |  |
| Object URLs revoked | 0 | 79 | - |  |
| Object URLs, peak active | 72 | 28 | -61% |  |
| Browser memory (PSS), peak (MB) | 1108.7 | 1122.5 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 1044 | 1043.2 | -0% |  |
| Browser memory (PSS), end (MB) | 1107.1 | 1118 | +1% |  |
| JS heap, peak (MB) | 37.4 | 36.6 | -2% |  |
| JS heap, end (MB) | 21.9 | 12.9 | -41% |  |

### raw-forward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 304 | 51.4 | -83% | lower is better |
| Time to show a photo, p95 (ms) | 650 | 114.9 | -82% |  |
| Image decodes (count) | 30 | 30 | 0% |  |
| Image decode time, total (ms) | 463.6 | 470 | +1% |  |
| RAW embedded-preview decodes (count) | 180 | 189 | +5% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 63.7 | 64.8 | +2% |  |
| RAW embedded-preview decode, total (ms) | 12757 | 14363.9 | +13% |  |
| Long tasks (count) | 14 | 11 | -21% | main thread blocked > 50 ms |
| Long task time, total (ms) | 724 | 588 | -19% |  |
| Frame time, p95 (ms) | 33.3 | 33.3 | 0% |  |
| Frames over 50 ms | 10 | 13 | +30% |  |
| Browser memory (PSS), peak (MB) | 1132.6 | 1226.9 | +8% | all browser processes |
| Browser memory (PSS), average (MB) | 900.3 | 945.4 | +5% |  |
| Browser memory (PSS), end (MB) | 960.7 | 932.2 | -3% |  |
| JS heap, peak (MB) | 42.2 | 49.3 | +17% |  |
| JS heap, end (MB) | 14.8 | 17.9 | +21% |  |

### raw-backward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 45.9 | 45.3 | -1% | lower is better |
| Time to show a photo, p95 (ms) | 56.5 | 63.5 | +12% |  |
| Image decodes (count) | 30 | 30 | 0% |  |
| Image decode time, total (ms) | 425.8 | 460.8 | +8% |  |
| RAW embedded-preview decodes (count) | 29 | 111 | +283% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 85.2 | 42.6 | -50% |  |
| RAW embedded-preview decode, total (ms) | 2176 | 6031.2 | +177% |  |
| Long tasks (count) | 1 | 5 | +400% | main thread blocked > 50 ms |
| Long task time, total (ms) | 50 | 259 | +418% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 4 | 3 | -25% |  |
| Browser memory (PSS), peak (MB) | 1168.9 | 1166.5 | -0% | all browser processes |
| Browser memory (PSS), average (MB) | 955.8 | 963 | +1% |  |
| Browser memory (PSS), end (MB) | 1040.5 | 1141.2 | +10% |  |
| JS heap, peak (MB) | 59.8 | 49.1 | -18% |  |
| JS heap, end (MB) | 27.1 | 37.9 | +40% |  |

### jpeg24-jump

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 143.8 | 127.9 | -11% | lower is better |
| Time to show a photo, p95 (ms) | 211.1 | 159.8 | -24% |  |
| Image decodes (count) | 9 | 9 | 0% |  |
| Image decode time, total (ms) | 853 | 777.3 | -9% |  |
| Wasted decodes (photo never shown) | 6 | 6 | 0% |  |
| Wasted decode time (ms) | 592 | 542.4 | -8% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 49 | 49 | 0% |  |
| Object URLs revoked | 0 | 26 | - |  |
| Object URLs, peak active | 49 | 48 | -2% |  |
| Browser memory (PSS), peak (MB) | 986.5 | 985.2 | -0% | all browser processes |
| Browser memory (PSS), average (MB) | 944 | 945.1 | +0% |  |
| Browser memory (PSS), end (MB) | 979.8 | 985.2 | +1% |  |
| JS heap, peak (MB) | 17.3 | 16.6 | -4% |  |
| JS heap, end (MB) | 11.1 | 14 | +26% |  |

### raw-jump

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 607.4 | 566.9 | -7% | lower is better |
| Time to show a photo, p95 (ms) | 664.1 | 667.5 | +1% |  |
| Image decodes (count) | 3 | 3 | 0% |  |
| Image decode time, total (ms) | 44.9 | 53.7 | +20% |  |
| RAW embedded-preview decodes (count) | 99 | 144 | +45% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 87.3 | 86.6 | -1% |  |
| RAW embedded-preview decode, total (ms) | 7907.9 | 12768 | +61% |  |
| Long tasks (count) | 6 | 9 | +50% | main thread blocked > 50 ms |
| Long task time, total (ms) | 312 | 464 | +49% |  |
| Frame time, p95 (ms) | 33.3 | 50 | +50% |  |
| Frames over 50 ms | 8 | 12 | +50% |  |
| Browser memory (PSS), peak (MB) | 1049.7 | 1169.3 | +11% | all browser processes |
| Browser memory (PSS), average (MB) | 764.3 | 834.3 | +9% |  |
| Browser memory (PSS), end (MB) | 728.2 | 637.1 | -13% |  |
| JS heap, peak (MB) | 47.8 | 27.8 | -42% |  |
| JS heap, end (MB) | 15.1 | 25.5 | +69% |  |

### jpeg24-zoom

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 13 | 13 | 0% |  |
| Object URLs, peak active | 13 | 13 | 0% |  |
| Browser memory (PSS), peak (MB) | 883.7 | 934.2 | +6% | all browser processes |
| Browser memory (PSS), average (MB) | 879.1 | 882 | +0% |  |
| Browser memory (PSS), end (MB) | 880.2 | 881 | +0% |  |
| JS heap, peak (MB) | 15.9 | 16.1 | +1% |  |
| JS heap, end (MB) | 13.6 | 14.1 | +4% |  |

### jpeg6-steps500

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 51.1 | 45 | -12% | lower is better |
| Time to show a photo, p95 (ms) | 68.5 | 74 | +8% |  |
| Image decodes (count) | 1500 | 1001 | -33% |  |
| Image decode time, total (ms) | 13428.3 | 13394.9 | -0% |  |
| Wasted decodes (photo never shown) | 2 | 4 | +100% |  |
| Wasted decode time (ms) | 10.5 | 24.2 | +130% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 512 | 512 | 0% |  |
| Object URLs revoked | 112 | 484 | +332% |  |
| Object URLs, peak active | 401 | 28 | -93% |  |
| Browser memory (PSS), peak (MB) | 1256.3 | 1264.1 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 1158.2 | 1169.3 | +1% |  |
| Browser memory (PSS), end (MB) | 1252.7 | 1255.2 | +0% |  |
| JS heap, peak (MB) | 40.8 | 39.2 | -4% |  |
| JS heap, end (MB) | 20.2 | 22.9 | +13% |  |
| Catalog/DB writes (count) | 999 | 999 | 0% | file close() calls |
| Catalog/DB write time, median (ms) | 0.7 | 0.6 | -14% |  |
| Catalog/DB write time, total (ms) | 883.8 | 865.2 | -2% |  |

Memory over 500 rate-and-advance steps (max in a 20-step window):

| Step | PSS before (MB) | PSS after (MB) | Heap before (MB) | Heap after (MB) | Active URLs before | Active URLs after |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | 1003.3 | 1007.2 | 21.2 | 18.6 | 30 | 28 |
| 100 | 1100.1 | 1113.8 | 38.3 | 36.9 | 130 | 28 |
| 200 | 1162.8 | 1169.5 | 35.2 | 36.7 | 230 | 28 |
| 300 | 1220.5 | 1236.7 | 37.1 | 38 | 330 | 28 |
| 400 | 1252.7 | 1255.8 | 38.5 | 38.9 | 400 | 28 |
| 500 | 1252.9 | 1262.3 | 32.6 | 33.2 | 400 | 28 |

### jpeg24-paced

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 115.1 | 120.8 | +5% | lower is better |
| Time to show a photo, p95 (ms) | 142.3 | 162.6 | +14% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 2707.4 | 2590.3 | -4% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 13.1 | 15.2 | +16% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 42 | 42 | 0% |  |
| Object URLs revoked | 0 | 14 | - |  |
| Object URLs, peak active | 42 | 28 | -33% |  |
| Browser memory (PSS), peak (MB) | 998.9 | 1003 | +0% | all browser processes |
| Browser memory (PSS), average (MB) | 956.7 | 963.1 | +1% |  |
| Browser memory (PSS), end (MB) | 998.9 | 997.3 | -0% |  |
| JS heap, peak (MB) | 23.8 | 24.3 | +2% |  |
| JS heap, end (MB) | 20.4 | 18.7 | -8% |  |

### jpeg24-paced-back

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 97.7 | 108.9 | +11% | lower is better |
| Time to show a photo, p95 (ms) | 127.6 | 204.6 | +60% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 3161 | 6093 | +93% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 17.7 | 26.7 | +51% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 1 | 0 | -100% |  |
| Object URLs created | 62 | 87 | +40% |  |
| Object URLs revoked | 0 | 59 | - |  |
| Object URLs, peak active | 62 | 28 | -55% |  |
| Browser memory (PSS), peak (MB) | 1063 | 1065.2 | +0% | all browser processes |
| Browser memory (PSS), average (MB) | 1025.8 | 1031.7 | +1% |  |
| Browser memory (PSS), end (MB) | 1055.4 | 1065.2 | +1% |  |
| JS heap, peak (MB) | 35.7 | 36.9 | +3% |  |
| JS heap, end (MB) | 13.5 | 11.2 | -17% |  |

### jpeg24-grid

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Images loaded in the grid, after the last page | 40 | 40 | 0% |  |
| RAW embedded-preview decodes (count) | 0 | 120 | - | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | - | 111.2 | - |  |
| RAW embedded-preview decode, total (ms) | 0 | 13198.1 | - |  |
| Long tasks (count) | 1 | 0 | -100% | main thread blocked > 50 ms |
| Long task time, total (ms) | 50 | 0 | -100% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 130 | 133 | +2% |  |
| Object URLs, peak active | 130 | 133 | +2% |  |
| Browser memory (PSS), peak (MB) | 1040.2 | 1160.7 | +12% | all browser processes |
| Browser memory (PSS), average (MB) | 992.7 | 1017.1 | +2% |  |
| Browser memory (PSS), end (MB) | 1007.4 | 976.5 | -3% |  |
| JS heap, peak (MB) | 19.9 | 22 | +11% |  |
| JS heap, end (MB) | 19.9 | 14.3 | -28% |  |

## CPU throttle 4x

### jpeg24-forward

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 215.3 | 171.6 | -20% | lower is better |
| Time to show a photo, p95 (ms) | 244.7 | 183.2 | -25% |  |
| Steps whose photo was never shown | 4 | 1 | -75% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 8143.3 | 6646.8 | -18% |  |
| Wasted decodes (photo never shown) | 14 | 4 | -71% |  |
| Wasted decode time (ms) | 1209.8 | 308.7 | -74% |  |
| Long tasks (count) | 8 | 1 | -88% | main thread blocked > 50 ms |
| Long task time, total (ms) | 469 | 57 | -88% |  |
| Frame time, p95 (ms) | 66.7 | 50 | -25% |  |
| Frames over 50 ms | 30 | 3 | -90% |  |
| Object URLs created | 52 | 52 | 0% |  |
| Object URLs revoked | 0 | 24 | - |  |
| Object URLs, peak active | 52 | 28 | -46% |  |
| Browser memory (PSS), peak (MB) | 976 | 984.2 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 959.8 | 965.8 | +1% |  |
| Browser memory (PSS), end (MB) | 976 | 984.2 | +1% |  |
| JS heap, peak (MB) | 23.8 | 26.3 | +11% |  |
| JS heap, end (MB) | 18.3 | 14.8 | -19% |  |

### jpeg24-backward

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 158.8 | 178.7 | +13% | lower is better |
| Time to show a photo, p95 (ms) | 254.7 | 238.9 | -6% |  |
| Steps whose photo was never shown | 18 | 12 | -33% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 11366.5 | 11350.6 | -0% |  |
| Wasted decodes (photo never shown) | 55 | 37 | -33% |  |
| Wasted decode time (ms) | 7037.9 | 4389 | -38% |  |
| Long tasks (count) | 0 | 2 | - | main thread blocked > 50 ms |
| Long task time, total (ms) | 0 | 138 | - |  |
| Frame time, p95 (ms) | 50 | 50 | 0% |  |
| Frames over 50 ms | 6 | 9 | +50% |  |
| Object URLs created | 72 | 107 | +49% |  |
| Object URLs revoked | 0 | 79 | - |  |
| Object URLs, peak active | 72 | 28 | -61% |  |
| Browser memory (PSS), peak (MB) | 1102.2 | 1089 | -1% | all browser processes |
| Browser memory (PSS), average (MB) | 1053.1 | 1049.6 | -0% |  |
| Browser memory (PSS), end (MB) | 1081.8 | 1089 | +1% |  |
| JS heap, peak (MB) | 38.5 | 38 | -1% |  |
| JS heap, end (MB) | 22.9 | 15.8 | -31% |  |

### raw-forward

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 4096.9 | 335.8 | -92% | lower is better |
| Time to show a photo, p95 (ms) | 4096.9 | 1135.3 | -72% |  |
| Steps whose photo was never shown | 29 | 25 | -14% | the user moved on before it was ready |
| Image decodes (count) | 1 | 5 | +400% |  |
| Image decode time, total (ms) | 71.3 | 355.7 | +399% |  |
| RAW embedded-preview decodes (count) | 164 | 150 | -9% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 676.5 | 232.5 | -66% |  |
| RAW embedded-preview decode, total (ms) | 131255.9 | 50529.4 | -62% |  |
| Long tasks (count) | 103 | 79 | -23% | main thread blocked > 50 ms |
| Long task time, total (ms) | 16724 | 12968 | -22% |  |
| Frame time, p95 (ms) | 250 | 216.7 | -13% |  |
| Frames over 50 ms | 156 | 112 | -28% |  |
| Browser memory (PSS), peak (MB) | 1080 | 1016.2 | -6% | all browser processes |
| Browser memory (PSS), average (MB) | 838.3 | 803.4 | -4% |  |
| Browser memory (PSS), end (MB) | 768.2 | 672 | -13% |  |
| JS heap, peak (MB) | 24.3 | 24 | -1% |  |
| JS heap, end (MB) | 14.4 | 21.1 | +47% |  |

### jpeg24-jump

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 191.8 | 192.1 | +0% | lower is better |
| Time to show a photo, p95 (ms) | 194.4 | 228.1 | +17% |  |
| Image decodes (count) | 9 | 9 | 0% |  |
| Image decode time, total (ms) | 658.2 | 738.2 | +12% |  |
| Wasted decodes (photo never shown) | 6 | 6 | 0% |  |
| Wasted decode time (ms) | 452.1 | 516.7 | +14% |  |
| Long tasks (count) | 4 | 4 | 0% | main thread blocked > 50 ms |
| Long task time, total (ms) | 253 | 306 | +21% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 6 | 6 | 0% |  |
| Object URLs created | 49 | 49 | 0% |  |
| Object URLs revoked | 0 | 26 | - |  |
| Object URLs, peak active | 49 | 48 | -2% |  |
| Browser memory (PSS), peak (MB) | 982 | 992.5 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 949.8 | 960.2 | +1% |  |
| Browser memory (PSS), end (MB) | 965.9 | 977 | +1% |  |
| JS heap, peak (MB) | 17.4 | 16.5 | -5% |  |
| JS heap, end (MB) | 13.6 | 13.9 | +2% |  |

### jpeg24-paced

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 168 | 170.9 | +2% | lower is better |
| Time to show a photo, p95 (ms) | 227 | 216.1 | -5% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 4948.9 | 5060.9 | +2% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 50.8 | 133.3 | +162% |  |
| Long tasks (count) | 2 | 0 | -100% | main thread blocked > 50 ms |
| Long task time, total (ms) | 172 | 0 | -100% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 4 | 5 | +25% |  |
| Object URLs created | 42 | 42 | 0% |  |
| Object URLs revoked | 0 | 14 | - |  |
| Object URLs, peak active | 42 | 28 | -33% |  |
| Browser memory (PSS), peak (MB) | 985.5 | 1004.2 | +2% | all browser processes |
| Browser memory (PSS), average (MB) | 958 | 973.5 | +2% |  |
| Browser memory (PSS), end (MB) | 982.6 | 1003.1 | +2% |  |
| JS heap, peak (MB) | 23.8 | 24.1 | +1% |  |
| JS heap, end (MB) | 12.8 | 15.3 | +20% |  |

### jpeg24-paced-back

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 135 | 140.1 | +4% | lower is better |
| Time to show a photo, p95 (ms) | 247.6 | 229.7 | -7% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 4827.1 | 6759.5 | +40% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 124.7 | 73.8 | -41% |  |
| Long tasks (count) | 4 | 0 | -100% | main thread blocked > 50 ms |
| Long task time, total (ms) | 384 | 0 | -100% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 10 | 10 | 0% |  |
| Object URLs created | 62 | 87 | +40% |  |
| Object URLs revoked | 0 | 59 | - |  |
| Object URLs, peak active | 62 | 28 | -55% |  |
| Browser memory (PSS), peak (MB) | 1070.7 | 1076.7 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 1032.5 | 1033.8 | +0% |  |
| Browser memory (PSS), end (MB) | 1069.8 | 1067.4 | -0% |  |
| JS heap, peak (MB) | 35.8 | 36.3 | +1% |  |
| JS heap, end (MB) | 27.6 | 34.9 | +26% |  |


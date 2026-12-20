# NATA viewer performance report, December 2026

Before and after numbers for the viewer work of 2026-12-20: a preparation window that leans the way the user steps, RAW
previews prepared ahead, stale work skipped, and preview memory let go outside the window. Measured on a desktop Chrome
and on a Galaxy Note10. **Before** is commit `012bcd0`; **after** is the commit that carries this report. Raw results are
in [`docs/perf-2026-12/`](perf-2026-12/); the benchmark is [`scripts/bench/`](../scripts/bench/).

## What was asked, and what became of it

| # | Idea | Result |
|---|---|---|
| 1 | Viewport tiling while zoomed at 100% | **Not built, measured first.** Cropping a 1280 x 800 tile out of a 24 MP photo with `createImageBitmap(file, x, y, w, h)` took 65 ms per tile (decoding the whole photo takes 72 ms: the browser decodes the entire JPEG to cut a tile) and it would save 85 MB of decoded memory only if the whole photo were not also kept. The current zoom (CSS transform on the `<img>`) already pans at 16.7 ms frames with no long task and flat memory (PSS 880 MB before and during zoom and pan). A tile would trade a 65 ms wait on every pan for 85 MB. |
| 2 | Asymmetric, direction-aware window | **Done.** `[current, +1, -1, +2, +3]` forward, `[current, -1, +1, -2, -3]` after two steps back in a row (`core/session/helpers/window.helpers.ts`), following the filter. Used by the image warm-up, the metadata reader and the RAW preload. Photos of 12 MP and up look one ahead only (see finding 4). |
| 3 | Embedded JPEG vs RAW decode | **Done.** Neighbouring RAW photos get their embedded preview only; the slow libraw decode runs only after 250 ms on a photo whose embedded preview is not sharp, or when the user zooms past 1x. |
| 4 | Priority queue, stale work skipped | **Done.** Every move bumps `navEpoch`; work for an older photo is skipped before it starts. The photo in view has a decode lane of its own, the neighbours share another (one decode each at a time). A decode that already started cannot be cancelled. |
| 5 | Strict memory release, thumbnail fallback | **Release done, thumbnails removed.** Preview URLs outside the window (and the filmstrip cells next to it) are revoked: live object URLs over 500 steps went from 400 to 28. RAW previews more than 12 places from the photo in view are revoked. The grid thumbnails (480 px JPEGs) were built, measured and **removed**: on the phone they raised long tasks from 9 to 77 and frames over 50 ms from 14 to 76, and on the desktop they saved no memory. After a far jump to a RAW its small thumbnail stands in for the previous photo. |

Also done in the same pass: titles and captions on the filter menu, a title on the label colour picker, tooltips on every
flag, star and label.

## Method and limits

- **Desktop:** a real Google Chrome 159, headless (software GL, no GPU), driven by Playwright over the DevTools protocol, on a
  12-core Linux machine. CPU throttle 1x (3 repeats, median) and 4x (once).
- **Phone:** a Galaxy Note10 (SM-N970F, Android 10), Chrome 159, over wireless adb, USB-powered, screen kept on, driven
  through `adb forward` to Chrome's DevTools socket. Smaller data (70 photos of 24 MP, 250 of 6 MP, 22 CR2), fewer steps
  (30 a flick, 20 paced, 200 in the long run, 8 grid pages), no CPU throttle and no zoom scenario. Memory is the whole
  `com.android.chrome` PSS from `dumpsys meminfo`. The two builds ran alternately, 3 repeats each.
- **Not done:** the DevTools MCP failed to connect in this session; Playwright over CDP did the same job on both devices.
- **Data:** JPEGs generated in the browser (6000 x 4000 and 3000 x 2000, from 8 distinct pictures) and real Canon CR2 files
  (26 MB each) from the Bookparty folder, all in the browser's private file system (OPFS).
- **Scenarios:** *forward* and *backward*: arrow key every 150 ms (RAW: every 700 ms, since a RAW takes about two seconds to
  open); *paced*: every 500 ms, about real sorting speed; *jump*: click photos 10, 15 and 120 in the filmstrip; *zoom*: 12
  wheel steps to 5x then a 40-step drag; *grid*: scroll through the grid page by page; *steps500*: rate the photo (a catalog
  write) and advance, 500 times (200 on the phone).
- **Metrics:** *time to show* from the key or click until the photo's own `<img>` is opaque and decoded (both in the page
  clock); *wasted decodes* are decodes of photos that were never shown; *PSS* is the proportional set size of all processes
  of that browser, sampled every 250 ms (every second or so on the phone); *RAW embedded-preview decodes* are the
  `createImageBitmap` calls; *write time* is each `close()` of a file the app wrote (catalog and database).
- PSS includes the whole browser (about 460 MB idle on the desktop), so small changes hide in it. Over 500 steps desktop PSS
  grows by about 250 MB in both builds and then levels off: it is browser-internal caches, not the object URLs we hold (live
  URLs: 400 before, 28 after; PSS did not follow).

To repeat it: build the two commits into two folders, serve each with `vite preview --outDir dist --port N`, then run
`BENCH_URL=http://localhost:N BENCH_LABEL=baseline-r1 BENCH_OUT=<dir> bunx playwright test -c scripts/bench/bench.config.ts viewer.bench`
(`BENCH_CPU=4` for the throttled pass, `BENCH_ONLY=a,b` to pick scenarios, `BENCH_RAW_DIR` for the CR2 folder; for the phone
`adb forward tcp:9222 localabstract:chrome_devtools_remote`, `adb reverse tcp:N tcp:N`, `BENCH_DEVICE=adb` and labels
`pbaseline-rN` / `pafter-rN`) and join the runs with `BEFORE=baseline AFTER=after bun scripts/bench/report.ts <dir>`.
`scripts/bench/tiling-probe.ts` is the tile probe.

## Findings worth knowing

1. **RAW: much faster.** Stepping through RAW photos at a sorting pace, median time to show: desktop 304 to 50 ms (-83%), p95
   650 to 88 ms; with the desktop CPU slowed 4x, 4,097 to 336 ms (-92%); on the phone 1,385 to 650 ms (-53%). The cost is more
   embedded-preview extractions in the background (each reads the file and cuts the JPEG out of it): the desktop memory peak
   is +2% to +9% in the RAW scenarios.
2. **24 MP JPEG: faster on the phone, even on the desktop.** Phone, flicking forward -13% median (p95 -20%) with browser memory
   -10% at the peak and -17% at the end; sorting pace forward -15% (p95 -20%); jump -35%. Desktop: jump -37% (p95 -32%),
   backward -3%, forward +7% (inside the noise of three repeats).
3. **6 MP JPEG: fewer decodes.** 500 steps (200 on the phone): image decodes down by a third (1,500 to 1,001; 600 to 401)
   because a photo that stays in the window is decoded once. Median time to show -14% on the desktop and -26% on the phone.
4. **A longer look-ahead hurts big photos.** The first version looked three ahead for every photo: 24 MP photos got slower
   (desktop forward flick +25%, paced +78%, jump +57%). A decoded 24 MP photo is about 96 MB and Chrome keeps little decoded
   image data, so extra decodes fight the one the user is waiting for. Photos of 12 MP and up now look one ahead, as before;
   smaller photos and RAW previews use the full window. For the same reason the filmstrip shows the viewer's own URL (one
   decode for both): making thumbnails for it while stepping slowed the viewer by up to 98%.
5. **The phone found what the desktop could not.** Grid thumbnails looked neutral on the desktop and janked the phone (long
   tasks 9 to 77); a RAW decode for a neighbour made the photo in view wait on a jump (+70%); previews released the moment
   they left the window made going back over RAW photos 8x slower. All three were fixed after the first phone run
   (thumbnails removed, a lane of its own for the photo in view, previews within 12 places kept). The grid on the phone is
   now equal to before (long tasks 9 to 9, frames over 50 ms 14 to 12).
6. **Writes did not change.** Catalog write median 0.6 to 0.7 ms in both builds.

## Update: RAW previews off the main thread (phone)

The numbers below this section were measured before this change. On the phone a RAW preview (resize plus encode) blocked
the main thread for 375 to 430 ms per photo, so every step waited for its own decode and the window never got ahead of
the user. The decode now runs in a small pool of workers (`raw-preview-pool.ts`, `raw-preview.worker.ts`, shared code in
`raw-embedded.ts`), `resizeQuality` is `"low"` (350 ms against 660 ms for an 18 MP preview, PSNR 53 dB or more against
`"high"`), and `getRawDimensions` reads the size from the JPEG header instead of a JS loop over 24 MB and up to three full
decodes. Phone medians of 3 runs, `BENCH_CPU=1`, built from the working tree with the service worker dropped before each
scenario (raw data: `docs/perf-2026-12/phone/pworker-r*-cpu1.json`):

| Scenario | Before (`3da6a91`) | Window + RAW path (`28dd815`) | RAW in workers |
|---|---|---|---|
| raw-backward | 146 ms | 577 ms | **125 ms** |
| raw-forward | 1290 ms (19 of 20 steps never shown) | 713 ms | **117 ms** (every step shown) |
| raw-jump | 1167 ms | 1097 ms | **679 ms** |

Desktop: raw-jump 289 to 238 ms, raw-backward and raw-forward unchanged (48 ms), long tasks on RAW 13 to 29 down to 0.
`jpeg24-*` is unchanged code and stays inside the noise.

**Correction.** An earlier version of this report quoted phone gains of -70%, -81% and -97%. They came from a desktop
Chrome that was labelled as the phone and are wrong; the phone numbers are the ones in this report.

## Still worse, or not understood (as measured before the worker change)

- **RAW stepping backward on the phone: +385% median (fixed by the worker change above)** (156 to 758 ms). The benchmark first flies forward through 20 RAW
  photos at 40 ms a photo; the old build decodes every one it flies past (wasted work, but a warm cache for the way back), the
  new build skips them, and a RAW takes 0.3 to 1.3 s on the phone, longer than the 700 ms step. On the desktop (decode 60 ms)
  it is equal (+1%). Photos you actually looked at are kept within 12 places, so this is the cost of going back over photos
  you never saw.
- **RAW jump: phone +42% (p95 +24%), desktop +13%.** The window preloads around every jump target, which competes with the
  target's own decode on a slow phone.
- **24 MP paced backward on the desktop: +20% median, p95 +51%** (98 to 118 ms, 128 to 193 ms); on the phone it is equal (+1%,
  p95 -8%) and backward flicking on the phone is +9%.
- **500 steps on the phone: long tasks 69 to 220**, although frames over 50 ms fell 17% and the median time to show -26%. Not
  explained; the desktop shows no long tasks in that scenario.

## Results

Each table: median of the repeats, change = (after - before) / before. For time, decodes, long tasks and memory, lower is
better. A "-" means the metric was not measured or was zero in both.

# Desktop

## Desktop, CPU throttle 1x

### jpeg24-forward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 106.1 | 113.5 | +7% | lower is better |
| Time to show a photo, p95 (ms) | 133.7 | 134.4 | +1% |  |
| Steps whose photo was never shown | 1 | 1 | 0% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 3045.6 | 2855 | -6% |  |
| Wasted decodes (photo never shown) | 5 | 5 | 0% |  |
| Wasted decode time (ms) | 270.2 | 172.8 | -36% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 52 | 52 | 0% |  |
| Object URLs revoked | 0 | 24 | - |  |
| Object URLs, peak active | 52 | 28 | -46% |  |
| Browser memory (PSS), peak (MB) | 981.1 | 990 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 958.8 | 970.7 | +1% |  |
| Browser memory (PSS), end (MB) | 977 | 986.7 | +1% |  |
| JS heap, peak (MB) | 23.2 | 23.1 | -0% |  |
| JS heap, end (MB) | 22.5 | 18 | -20% |  |

### jpeg24-backward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 120.3 | 116.1 | -3% | lower is better |
| Time to show a photo, p95 (ms) | 187.9 | 178.5 | -5% |  |
| Steps whose photo was never shown | 10 | 7 | -30% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 10356.2 | 10812.7 | +4% |  |
| Wasted decodes (photo never shown) | 31 | 23 | -26% |  |
| Wasted decode time (ms) | 4089.4 | 2082.3 | -49% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 2 | 1 | -50% |  |
| Object URLs created | 72 | 107 | +49% |  |
| Object URLs revoked | 0 | 79 | - |  |
| Object URLs, peak active | 72 | 28 | -61% |  |
| Browser memory (PSS), peak (MB) | 1108.7 | 1118.1 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 1044 | 1050.7 | +1% |  |
| Browser memory (PSS), end (MB) | 1107.1 | 1112.4 | +0% |  |
| JS heap, peak (MB) | 37.4 | 36.1 | -3% |  |
| JS heap, end (MB) | 21.9 | 22 | +0% |  |

### raw-forward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 304 | 50.4 | -83% | lower is better |
| Time to show a photo, p95 (ms) | 650 | 87.8 | -86% |  |
| Image decodes (count) | 30 | 30 | 0% |  |
| Image decode time, total (ms) | 463.6 | 506.4 | +9% |  |
| RAW embedded-preview decodes (count) | 180 | 189 | +5% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 63.7 | 61.3 | -4% |  |
| RAW embedded-preview decode, total (ms) | 12757 | 13502.7 | +6% |  |
| Long tasks (count) | 14 | 9 | -36% | main thread blocked > 50 ms |
| Long task time, total (ms) | 724 | 466 | -36% |  |
| Frame time, p95 (ms) | 33.3 | 33.3 | 0% |  |
| Frames over 50 ms | 10 | 11 | +10% |  |
| Browser memory (PSS), peak (MB) | 1132.6 | 1158.2 | +2% | all browser processes |
| Browser memory (PSS), average (MB) | 900.3 | 908 | +1% |  |
| Browser memory (PSS), end (MB) | 960.7 | 968.2 | +1% |  |
| JS heap, peak (MB) | 42.2 | 51.3 | +22% |  |
| JS heap, end (MB) | 14.8 | 36.4 | +146% |  |

### raw-backward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 45.9 | 46.5 | +1% | lower is better |
| Time to show a photo, p95 (ms) | 56.5 | 61 | +8% |  |
| Image decodes (count) | 30 | 30 | 0% |  |
| Image decode time, total (ms) | 425.8 | 453.7 | +7% |  |
| RAW embedded-preview decodes (count) | 29 | 108 | +272% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 85.2 | 40.1 | -53% |  |
| RAW embedded-preview decode, total (ms) | 2176 | 5492.3 | +152% |  |
| Long tasks (count) | 1 | 3 | +200% | main thread blocked > 50 ms |
| Long task time, total (ms) | 50 | 155 | +210% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 4 | 4 | 0% |  |
| Browser memory (PSS), peak (MB) | 1168.9 | 1241.3 | +6% | all browser processes |
| Browser memory (PSS), average (MB) | 955.8 | 987.8 | +3% |  |
| Browser memory (PSS), end (MB) | 1040.5 | 1090.3 | +5% |  |
| JS heap, peak (MB) | 59.8 | 52.8 | -12% |  |
| JS heap, end (MB) | 27.1 | 23.5 | -13% |  |

### jpeg24-jump

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 143.8 | 90.5 | -37% | lower is better |
| Time to show a photo, p95 (ms) | 211.1 | 143.3 | -32% |  |
| Image decodes (count) | 9 | 9 | 0% |  |
| Image decode time, total (ms) | 853 | 646.1 | -24% |  |
| Wasted decodes (photo never shown) | 6 | 6 | 0% |  |
| Wasted decode time (ms) | 592 | 454.6 | -23% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 49 | 48 | -2% |  |
| Object URLs revoked | 0 | 26 | - |  |
| Object URLs, peak active | 49 | 48 | -2% |  |
| Browser memory (PSS), peak (MB) | 986.5 | 986.5 | 0% | all browser processes |
| Browser memory (PSS), average (MB) | 944 | 944.9 | +0% |  |
| Browser memory (PSS), end (MB) | 979.8 | 982.5 | +0% |  |
| JS heap, peak (MB) | 17.3 | 15.6 | -10% |  |
| JS heap, end (MB) | 11.1 | 14.2 | +28% |  |

### raw-jump

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 607.4 | 687.2 | +13% | lower is better |
| Time to show a photo, p95 (ms) | 664.1 | 775.9 | +17% |  |
| Image decodes (count) | 3 | 3 | 0% |  |
| Image decode time, total (ms) | 44.9 | 48.6 | +8% |  |
| RAW embedded-preview decodes (count) | 99 | 144 | +45% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 87.3 | 90.9 | +4% |  |
| RAW embedded-preview decode, total (ms) | 7907.9 | 13578 | +72% |  |
| Long tasks (count) | 6 | 6 | 0% | main thread blocked > 50 ms |
| Long task time, total (ms) | 312 | 330 | +6% |  |
| Frame time, p95 (ms) | 33.3 | 50 | +50% |  |
| Frames over 50 ms | 8 | 14 | +75% |  |
| Browser memory (PSS), peak (MB) | 1049.7 | 1147.3 | +9% | all browser processes |
| Browser memory (PSS), average (MB) | 764.3 | 837.4 | +10% |  |
| Browser memory (PSS), end (MB) | 728.2 | 827.4 | +14% |  |
| JS heap, peak (MB) | 47.8 | 36.6 | -23% |  |
| JS heap, end (MB) | 15.1 | 32 | +112% |  |

### jpeg24-zoom

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 13 | 13 | 0% |  |
| Object URLs, peak active | 13 | 13 | 0% |  |
| Browser memory (PSS), peak (MB) | 883.7 | 936 | +6% | all browser processes |
| Browser memory (PSS), average (MB) | 879.1 | 878.7 | -0% |  |
| Browser memory (PSS), end (MB) | 880.2 | 875.1 | -1% |  |
| JS heap, peak (MB) | 15.9 | 16.3 | +3% |  |
| JS heap, end (MB) | 13.6 | 14.1 | +4% |  |

### jpeg6-steps500

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 51.1 | 44.1 | -14% | lower is better |
| Time to show a photo, p95 (ms) | 68.5 | 72.8 | +6% |  |
| Image decodes (count) | 1500 | 1001 | -33% |  |
| Image decode time, total (ms) | 13428.3 | 13226.5 | -2% |  |
| Wasted decodes (photo never shown) | 2 | 4 | +100% |  |
| Wasted decode time (ms) | 10.5 | 44.5 | +324% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 512 | 512 | 0% |  |
| Object URLs revoked | 112 | 484 | +332% |  |
| Object URLs, peak active | 401 | 28 | -93% |  |
| Browser memory (PSS), peak (MB) | 1256.3 | 1256.3 | 0% | all browser processes |
| Browser memory (PSS), average (MB) | 1158.2 | 1155.8 | -0% |  |
| Browser memory (PSS), end (MB) | 1252.7 | 1237.5 | -1% |  |
| JS heap, peak (MB) | 40.8 | 39.3 | -4% |  |
| JS heap, end (MB) | 20.2 | 22.8 | +13% |  |
| Catalog/DB writes (count) | 999 | 999 | 0% | file close() calls |
| Catalog/DB write time, median (ms) | 0.7 | 0.6 | -14% |  |
| Catalog/DB write time, total (ms) | 883.8 | 779.6 | -12% |  |

Memory over the rate-and-advance steps (max in a window around each point):

| Step | PSS before (MB) | PSS after (MB) | Heap before (MB) | Heap after (MB) | Active URLs before | Active URLs after |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | 1003.3 | 1000.4 | 21.2 | 21.5 | 30 | 28 |
| 100 | 1100.1 | 1092.2 | 38.3 | 35 | 130 | 28 |
| 200 | 1162.8 | 1151.7 | 35.2 | 36.3 | 230 | 28 |
| 300 | 1220.5 | 1219.7 | 37.1 | 37.4 | 330 | 28 |
| 400 | 1252.7 | 1249.2 | 38.5 | 38.4 | 400 | 28 |
| 500 | 1252.9 | 1248.1 | 32.6 | 32.8 | 400 | 28 |

### jpeg24-paced

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 115.1 | 121.5 | +6% | lower is better |
| Time to show a photo, p95 (ms) | 142.3 | 136.2 | -4% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 2707.4 | 2795.4 | +3% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 13.1 | 6.3 | -52% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 42 | 42 | 0% |  |
| Object URLs revoked | 0 | 14 | - |  |
| Object URLs, peak active | 42 | 28 | -33% |  |
| Browser memory (PSS), peak (MB) | 998.9 | 1001.6 | +0% | all browser processes |
| Browser memory (PSS), average (MB) | 956.7 | 968 | +1% |  |
| Browser memory (PSS), end (MB) | 998.9 | 999.3 | +0% |  |
| JS heap, peak (MB) | 23.8 | 23.4 | -2% |  |
| JS heap, end (MB) | 20.4 | 15.3 | -25% |  |

### jpeg24-paced-back

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 97.7 | 117.5 | +20% | lower is better |
| Time to show a photo, p95 (ms) | 127.6 | 193.3 | +51% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 3161 | 3821 | +21% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 17.7 | 25.9 | +46% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 1 | 0 | -100% |  |
| Object URLs created | 62 | 87 | +40% |  |
| Object URLs revoked | 0 | 59 | - |  |
| Object URLs, peak active | 62 | 28 | -55% |  |
| Browser memory (PSS), peak (MB) | 1063 | 1060.6 | -0% | all browser processes |
| Browser memory (PSS), average (MB) | 1025.8 | 1030.1 | +0% |  |
| Browser memory (PSS), end (MB) | 1055.4 | 1059.7 | +0% |  |
| JS heap, peak (MB) | 35.7 | 36 | +1% |  |
| JS heap, end (MB) | 13.5 | 23.7 | +76% |  |

### jpeg24-grid

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Images loaded in the grid, after the last page | 40 | 40 | 0% |  |
| Long tasks (count) | 1 | 1 | 0% | main thread blocked > 50 ms |
| Long task time, total (ms) | 50 | 52 | +4% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Object URLs created | 130 | 130 | 0% |  |
| Object URLs, peak active | 130 | 130 | 0% |  |
| Browser memory (PSS), peak (MB) | 1040.2 | 1038.8 | -0% | all browser processes |
| Browser memory (PSS), average (MB) | 992.7 | 992.5 | -0% |  |
| Browser memory (PSS), end (MB) | 1007.4 | 994.3 | -1% |  |
| JS heap, peak (MB) | 19.9 | 24 | +21% |  |
| JS heap, end (MB) | 19.9 | 24 | +21% |  |

## Desktop, CPU throttle 4x

### jpeg24-forward

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 215.3 | 167.6 | -22% | lower is better |
| Time to show a photo, p95 (ms) | 244.7 | 222.6 | -9% |  |
| Steps whose photo was never shown | 4 | 0 | -100% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 8143.3 | 6392.1 | -22% |  |
| Wasted decodes (photo never shown) | 14 | 2 | -86% |  |
| Wasted decode time (ms) | 1209.8 | 49.7 | -96% |  |
| Long tasks (count) | 8 | 2 | -75% | main thread blocked > 50 ms |
| Long task time, total (ms) | 469 | 104 | -78% |  |
| Frame time, p95 (ms) | 66.7 | 33.3 | -50% |  |
| Frames over 50 ms | 30 | 4 | -87% |  |
| Object URLs created | 52 | 52 | 0% |  |
| Object URLs revoked | 0 | 24 | - |  |
| Object URLs, peak active | 52 | 28 | -46% |  |
| Browser memory (PSS), peak (MB) | 976 | 981.7 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 959.8 | 962.9 | +0% |  |
| Browser memory (PSS), end (MB) | 976 | 981.7 | +1% |  |
| JS heap, peak (MB) | 23.8 | 26.2 | +10% |  |
| JS heap, end (MB) | 18.3 | 18 | -2% |  |

### jpeg24-backward

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 158.8 | 119.3 | -25% | lower is better |
| Time to show a photo, p95 (ms) | 254.7 | 223 | -12% |  |
| Steps whose photo was never shown | 18 | 21 | +17% | the user moved on before it was ready |
| Image decodes (count) | 120 | 120 | 0% |  |
| Image decode time, total (ms) | 11366.5 | 11192.9 | -2% |  |
| Wasted decodes (photo never shown) | 55 | 64 | +16% |  |
| Wasted decode time (ms) | 7037.9 | 6841.3 | -3% |  |
| Frame time, p95 (ms) | 50 | 50 | 0% |  |
| Frames over 50 ms | 6 | 6 | 0% |  |
| Object URLs created | 72 | 107 | +49% |  |
| Object URLs revoked | 0 | 79 | - |  |
| Object URLs, peak active | 72 | 28 | -61% |  |
| Browser memory (PSS), peak (MB) | 1102.2 | 1148.3 | +4% | all browser processes |
| Browser memory (PSS), average (MB) | 1053.1 | 1060 | +1% |  |
| Browser memory (PSS), end (MB) | 1081.8 | 1120 | +4% |  |
| JS heap, peak (MB) | 38.5 | 37.6 | -2% |  |
| JS heap, end (MB) | 22.9 | 10.8 | -53% |  |

### raw-forward

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 4096.9 | 493.5 | -88% | lower is better |
| Time to show a photo, p95 (ms) | 4096.9 | 2185.9 | -47% |  |
| Steps whose photo was never shown | 29 | 24 | -17% | the user moved on before it was ready |
| Image decodes (count) | 1 | 6 | +500% |  |
| Image decode time, total (ms) | 71.3 | 642.9 | +802% |  |
| RAW embedded-preview decodes (count) | 164 | 165 | +1% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 676.5 | 350.1 | -48% |  |
| RAW embedded-preview decode, total (ms) | 131255.9 | 69874.5 | -47% |  |
| Long tasks (count) | 103 | 93 | -10% | main thread blocked > 50 ms |
| Long task time, total (ms) | 16724 | 14205 | -15% |  |
| Frame time, p95 (ms) | 250 | 216.7 | -13% |  |
| Frames over 50 ms | 156 | 129 | -17% |  |
| Browser memory (PSS), peak (MB) | 1080 | 1158.9 | +7% | all browser processes |
| Browser memory (PSS), average (MB) | 838.3 | 822.7 | -2% |  |
| Browser memory (PSS), end (MB) | 768.2 | 688.4 | -10% |  |
| JS heap, peak (MB) | 24.3 | 26.4 | +9% |  |
| JS heap, end (MB) | 14.4 | 20.6 | +43% |  |

### jpeg24-jump

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 191.8 | 157.4 | -18% | lower is better |
| Time to show a photo, p95 (ms) | 194.4 | 194.4 | 0% |  |
| Image decodes (count) | 9 | 9 | 0% |  |
| Image decode time, total (ms) | 658.2 | 548.4 | -17% |  |
| Wasted decodes (photo never shown) | 6 | 6 | 0% |  |
| Wasted decode time (ms) | 452.1 | 427.3 | -5% |  |
| Long tasks (count) | 4 | 4 | 0% | main thread blocked > 50 ms |
| Long task time, total (ms) | 253 | 297 | +17% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 6 | 6 | 0% |  |
| Object URLs created | 49 | 48 | -2% |  |
| Object URLs revoked | 0 | 26 | - |  |
| Object URLs, peak active | 49 | 48 | -2% |  |
| Browser memory (PSS), peak (MB) | 982 | 974.7 | -1% | all browser processes |
| Browser memory (PSS), average (MB) | 949.8 | 946.3 | -0% |  |
| Browser memory (PSS), end (MB) | 965.9 | 970.5 | +0% |  |
| JS heap, peak (MB) | 17.4 | 17.4 | 0% |  |
| JS heap, end (MB) | 13.6 | 11.3 | -17% |  |

### jpeg24-paced

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 168 | 166.1 | -1% | lower is better |
| Time to show a photo, p95 (ms) | 227 | 220.1 | -3% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 4948.9 | 4876.8 | -1% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 50.8 | 121.1 | +138% |  |
| Long tasks (count) | 2 | 1 | -50% | main thread blocked > 50 ms |
| Long task time, total (ms) | 172 | 54 | -69% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 4 | 1 | -75% |  |
| Object URLs created | 42 | 42 | 0% |  |
| Object URLs revoked | 0 | 14 | - |  |
| Object URLs, peak active | 42 | 28 | -33% |  |
| Browser memory (PSS), peak (MB) | 985.5 | 979 | -1% | all browser processes |
| Browser memory (PSS), average (MB) | 958 | 958.5 | +0% |  |
| Browser memory (PSS), end (MB) | 982.6 | 974.8 | -1% |  |
| JS heap, peak (MB) | 23.8 | 24 | +1% |  |
| JS heap, end (MB) | 12.8 | 12.6 | -2% |  |

### jpeg24-paced-back

Repeats: before 1, after 1. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 135 | 166.3 | +23% | lower is better |
| Time to show a photo, p95 (ms) | 247.6 | 220.3 | -11% |  |
| Image decodes (count) | 90 | 90 | 0% |  |
| Image decode time, total (ms) | 4827.1 | 5763.7 | +19% |  |
| Wasted decodes (photo never shown) | 2 | 2 | 0% |  |
| Wasted decode time (ms) | 124.7 | 121.6 | -2% |  |
| Long tasks (count) | 4 | 0 | -100% | main thread blocked > 50 ms |
| Long task time, total (ms) | 384 | 0 | -100% |  |
| Frame time, p95 (ms) | 16.7 | 16.7 | 0% |  |
| Frames over 50 ms | 10 | 3 | -70% |  |
| Object URLs created | 62 | 87 | +40% |  |
| Object URLs revoked | 0 | 59 | - |  |
| Object URLs, peak active | 62 | 28 | -55% |  |
| Browser memory (PSS), peak (MB) | 1070.7 | 1059.9 | -1% | all browser processes |
| Browser memory (PSS), average (MB) | 1032.5 | 1029 | -0% |  |
| Browser memory (PSS), end (MB) | 1069.8 | 1050.3 | -2% |  |
| JS heap, peak (MB) | 35.8 | 34.2 | -4% |  |
| JS heap, end (MB) | 27.6 | 23.6 | -14% |  |



# Phone

## Phone (Galaxy Note10), no throttle

### jpeg24-forward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 651.9 | 568.4 | -13% | lower is better |
| Time to show a photo, p95 (ms) | 1185.4 | 944.6 | -20% |  |
| Steps whose photo was never shown | 22 | 22 | 0% | the user moved on before it was ready |
| Image decodes (count) | 73 | 75 | +3% |  |
| Image decode time, total (ms) | 25236.9 | 23606.2 | -6% |  |
| Wasted decodes (photo never shown) | 51 | 49 | -4% |  |
| Wasted decode time (ms) | 18726.8 | 17723.6 | -5% |  |
| Long tasks (count) | 52 | 55 | +6% | main thread blocked > 50 ms |
| Long task time, total (ms) | 12102 | 11568 | -4% |  |
| Frame time, p95 (ms) | 454.2 | 404.7 | -11% |  |
| Frames over 50 ms | 69 | 62 | -10% |  |
| Object URLs created | 41 | 41 | 0% |  |
| Object URLs revoked | 0 | 14 | - |  |
| Object URLs, peak active | 41 | 27 | -34% |  |
| Browser memory (PSS), peak (MB) | 316.1 | 283.1 | -10% | all browser processes |
| Browser memory (PSS), average (MB) | 303.4 | 250 | -18% |  |
| Browser memory (PSS), end (MB) | 301.1 | 248.8 | -17% |  |
| JS heap, peak (MB) | 17 | 17.8 | +5% |  |
| JS heap, end (MB) | 10.9 | 12.1 | +11% |  |

### jpeg24-backward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 569.8 | 622 | +9% | lower is better |
| Time to show a photo, p95 (ms) | 1408.1 | 1315.1 | -7% |  |
| Steps whose photo was never shown | 18 | 23 | +28% | the user moved on before it was ready |
| Image decodes (count) | 73 | 75 | +3% |  |
| Image decode time, total (ms) | 20470.2 | 24320.5 | +19% |  |
| Wasted decodes (photo never shown) | 44 | 55 | +25% |  |
| Wasted decode time (ms) | 12648 | 17970.9 | +42% |  |
| Long tasks (count) | 55 | 64 | +16% | main thread blocked > 50 ms |
| Long task time, total (ms) | 16494 | 15736 | -5% |  |
| Frame time, p95 (ms) | 621.8 | 507.4 | -18% |  |
| Frames over 50 ms | 64 | 76 | +19% |  |
| Object URLs created | 61 | 85 | +39% |  |
| Object URLs revoked | 0 | 58 | - |  |
| Object URLs, peak active | 61 | 27 | -56% |  |
| Browser memory (PSS), peak (MB) | 271.6 | 266.4 | -2% | all browser processes |
| Browser memory (PSS), average (MB) | 253.9 | 249.3 | -2% |  |
| Browser memory (PSS), end (MB) | 245.8 | 248.4 | +1% |  |
| JS heap, peak (MB) | 18.8 | 17.6 | -6% |  |
| JS heap, end (MB) | 15.7 | 12.3 | -22% |  |

### raw-forward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 1385 | 649.7 | -53% | lower is better |
| Time to show a photo, p95 (ms) | 1385 | 1044.3 | -25% |  |
| Steps whose photo was never shown | 19 | 13 | -32% | the user moved on before it was ready |
| Image decodes (count) | 1 | 7 | +600% |  |
| Image decode time, total (ms) | 29.1 | 250.8 | +762% |  |
| RAW embedded-preview decodes (count) | 108 | 103 | -5% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 492.1 | 392.3 | -20% |  |
| RAW embedded-preview decode, total (ms) | 55700.6 | 43945.7 | -21% |  |
| Long tasks (count) | 75 | 75 | 0% | main thread blocked > 50 ms |
| Long task time, total (ms) | 12993 | 12332 | -5% |  |
| Frame time, p95 (ms) | 185.1 | 135 | -27% |  |
| Frames over 50 ms | 88 | 90 | +2% |  |
| Browser memory (PSS), peak (MB) | 324.8 | 331.4 | +2% | all browser processes |
| Browser memory (PSS), average (MB) | 278.8 | 280.8 | +1% |  |
| Browser memory (PSS), end (MB) | 251.6 | 252 | +0% |  |
| JS heap, peak (MB) | 17.5 | 23.2 | +33% |  |
| JS heap, end (MB) | 14.1 | 16 | +13% |  |

### raw-backward

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 156.3 | 757.5 | +385% | lower is better |
| Time to show a photo, p95 (ms) | 290.2 | 966.2 | +233% |  |
| Steps whose photo was never shown | 0 | 4 | - | the user moved on before it was ready |
| Image decodes (count) | 15 | 11 | -27% |  |
| Image decode time, total (ms) | 751.1 | 412.7 | -45% |  |
| RAW embedded-preview decodes (count) | 21 | 58 | +176% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 274.1 | 182.2 | -34% |  |
| RAW embedded-preview decode, total (ms) | 5764.9 | 14068.2 | +144% |  |
| Long tasks (count) | 21 | 41 | +95% | main thread blocked > 50 ms |
| Long task time, total (ms) | 2162 | 7610 | +252% |  |
| Frame time, p95 (ms) | 17.4 | 118 | +578% |  |
| Frames over 50 ms | 29 | 53 | +83% |  |
| Browser memory (PSS), peak (MB) | 316.1 | 315.8 | -0% | all browser processes |
| Browser memory (PSS), average (MB) | 270.7 | 260.2 | -4% |  |
| Browser memory (PSS), end (MB) | 268.8 | 250.5 | -7% |  |
| JS heap, peak (MB) | 33.2 | 18.8 | -43% |  |
| JS heap, end (MB) | 26.8 | 13.5 | -50% |  |

### jpeg24-paced

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 618.8 | 526.4 | -15% | lower is better |
| Time to show a photo, p95 (ms) | 1074.8 | 858.5 | -20% |  |
| Steps whose photo was never shown | 6 | 3 | -50% | the user moved on before it was ready |
| Image decodes (count) | 55 | 58 | +5% |  |
| Image decode time, total (ms) | 20902.6 | 17766.7 | -15% |  |
| Wasted decodes (photo never shown) | 15 | 9 | -40% |  |
| Wasted decode time (ms) | 4904.1 | 2051.3 | -58% |  |
| Long tasks (count) | 43 | 33 | -23% | main thread blocked > 50 ms |
| Long task time, total (ms) | 9705 | 8140 | -16% |  |
| Frame time, p95 (ms) | 252.6 | 219.4 | -13% |  |
| Frames over 50 ms | 54 | 61 | +13% |  |
| Object URLs created | 31 | 31 | 0% |  |
| Object URLs revoked | 0 | 4 | - |  |
| Object URLs, peak active | 31 | 27 | -13% |  |
| Browser memory (PSS), peak (MB) | 263.1 | 264.8 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 247.1 | 249.4 | +1% |  |
| Browser memory (PSS), end (MB) | 245.9 | 248.2 | +1% |  |
| JS heap, peak (MB) | 17.4 | 16.9 | -3% |  |
| JS heap, end (MB) | 12.2 | 15.3 | +25% |  |

### jpeg24-paced-back

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 638.8 | 644.4 | +1% | lower is better |
| Time to show a photo, p95 (ms) | 1353.9 | 1239.4 | -8% |  |
| Steps whose photo was never shown | 6 | 8 | +33% | the user moved on before it was ready |
| Image decodes (count) | 56 | 58 | +4% |  |
| Image decode time, total (ms) | 14813.5 | 12827.2 | -13% |  |
| Wasted decodes (photo never shown) | 16 | 24 | +50% |  |
| Wasted decode time (ms) | 3424.6 | 4983.4 | +46% |  |
| Long tasks (count) | 37 | 38 | +3% | main thread blocked > 50 ms |
| Long task time, total (ms) | 11116 | 11644 | +5% |  |
| Frame time, p95 (ms) | 454 | 455.1 | +0% |  |
| Frames over 50 ms | 59 | 60 | +2% |  |
| Object URLs created | 51 | 65 | +27% |  |
| Object URLs revoked | 0 | 38 | - |  |
| Object URLs, peak active | 51 | 27 | -47% |  |
| Browser memory (PSS), peak (MB) | 263.2 | 265.8 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 246.6 | 249.7 | +1% |  |
| Browser memory (PSS), end (MB) | 244.9 | 248.8 | +2% |  |
| JS heap, peak (MB) | 17.8 | 18 | +1% |  |
| JS heap, end (MB) | 14.5 | 16.4 | +13% |  |

### jpeg24-jump

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 501.3 | 325.2 | -35% | lower is better |
| Time to show a photo, p95 (ms) | 639.6 | 654.1 | +2% |  |
| Image decodes (count) | 9 | 9 | 0% |  |
| Image decode time, total (ms) | 1732.4 | 1450.1 | -16% |  |
| Wasted decodes (photo never shown) | 6 | 6 | 0% |  |
| Wasted decode time (ms) | 1409.1 | 1088.4 | -23% |  |
| Long tasks (count) | 8 | 8 | 0% | main thread blocked > 50 ms |
| Long task time, total (ms) | 930 | 613 | -34% |  |
| Frame time, p95 (ms) | 17.6 | 17.1 | -3% |  |
| Frames over 50 ms | 15 | 13 | -13% |  |
| Object URLs created | 47 | 47 | 0% |  |
| Object URLs revoked | 0 | 25 | - |  |
| Object URLs, peak active | 47 | 46 | -2% |  |
| Browser memory (PSS), peak (MB) | 262.8 | 264.8 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 237.2 | 240.3 | +1% |  |
| Browser memory (PSS), end (MB) | 232.4 | 236.9 | +2% |  |
| JS heap, peak (MB) | 15.5 | 16.6 | +7% |  |
| JS heap, end (MB) | 12.4 | 12.5 | +1% |  |

### raw-jump

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 1229 | 1751.3 | +42% | lower is better |
| Time to show a photo, p95 (ms) | 2176.9 | 2707.5 | +24% |  |
| Image decodes (count) | 3 | 3 | 0% |  |
| Image decode time, total (ms) | 94.6 | 107.2 | +13% |  |
| RAW embedded-preview decodes (count) | 57 | 94 | +65% | createImageBitmap calls |
| RAW embedded-preview decode, median (ms) | 261.7 | 303.8 | +16% |  |
| RAW embedded-preview decode, total (ms) | 16314.1 | 31643.5 | +94% |  |
| Long tasks (count) | 41 | 63 | +54% | main thread blocked > 50 ms |
| Long task time, total (ms) | 5735 | 10487 | +83% |  |
| Frame time, p95 (ms) | 115.7 | 134.9 | +17% |  |
| Frames over 50 ms | 52 | 80 | +54% |  |
| Browser memory (PSS), peak (MB) | 315.3 | 329.8 | +5% | all browser processes |
| Browser memory (PSS), average (MB) | 255.1 | 268.2 | +5% |  |
| Browser memory (PSS), end (MB) | 236 | 238.4 | +1% |  |
| JS heap, peak (MB) | 21 | 18.8 | -10% |  |
| JS heap, end (MB) | 12.8 | 17.5 | +37% |  |

### jpeg24-grid

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Images loaded in the grid, after the last page | 20 | 20 | 0% |  |
| Long tasks (count) | 9 | 9 | 0% | main thread blocked > 50 ms |
| Long task time, total (ms) | 871 | 863 | -1% |  |
| Frame time, p95 (ms) | 17.2 | 17.1 | -1% |  |
| Frames over 50 ms | 14 | 12 | -14% |  |
| Object URLs created | 70 | 70 | 0% |  |
| Object URLs, peak active | 70 | 70 | 0% |  |
| Browser memory (PSS), peak (MB) | 262 | 265.1 | +1% | all browser processes |
| Browser memory (PSS), average (MB) | 231.5 | 238.2 | +3% |  |
| Browser memory (PSS), end (MB) | 229.1 | 235.2 | +3% |  |
| JS heap, peak (MB) | 15.3 | 15.8 | +3% |  |
| JS heap, end (MB) | 13.2 | 14.2 | +8% |  |

### jpeg6-steps500

Repeats: before 3, after 3. Median over repeats.

| Metric | Before | After | Change | Note |
|---|---:|---:|---:|---|
| Time to show a photo, median (ms) | 173.6 | 129.1 | -26% | lower is better |
| Time to show a photo, p95 (ms) | 243.5 | 228.9 | -6% |  |
| Image decodes (count) | 600 | 401 | -33% |  |
| Image decode time, total (ms) | 43472.6 | 18845 | -57% |  |
| Wasted decodes (photo never shown) | 2 | 4 | +100% |  |
| Wasted decode time (ms) | 150.9 | 244.4 | +62% |  |
| Long tasks (count) | 69 | 220 | +219% | main thread blocked > 50 ms |
| Long task time, total (ms) | 4419 | 12142 | +175% |  |
| Frame time, p95 (ms) | 50.5 | 50.6 | +0% |  |
| Frames over 50 ms | 435 | 361 | -17% |  |
| Object URLs created | 211 | 211 | 0% |  |
| Object URLs revoked | 0 | 184 | - |  |
| Object URLs, peak active | 211 | 27 | -87% |  |
| Browser memory (PSS), peak (MB) | 256.8 | 263.8 | +3% | all browser processes |
| Browser memory (PSS), average (MB) | 240.5 | 246.7 | +3% |  |
| Browser memory (PSS), end (MB) | 241.2 | 247.9 | +3% |  |
| JS heap, peak (MB) | 18.8 | 21.2 | +13% |  |
| JS heap, end (MB) | 16.5 | 18.6 | +13% |  |
| Catalog/DB writes (count) | 400 | 400 | 0% | file close() calls |
| Catalog/DB write time, median (ms) | 4.5 | 4 | -11% |  |
| Catalog/DB write time, total (ms) | 2656 | 2499.5 | -6% |  |

Memory over the rate-and-advance steps (max in a window around each point):

| Step | PSS before (MB) | PSS after (MB) | Heap before (MB) | Heap after (MB) | Active URLs before | Active URLs after |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | 256.8 | 263.8 | 16.6 | 17.7 | 18 | 18 |
| 40 | 240.6 | 246.9 | 15.2 | 18.9 | 58 | 27 |
| 80 | 240.6 | 246.8 | 17.2 | 18.7 | 98 | 27 |
| 120 | 240.5 | 247.4 | 18.4 | 19 | 138 | 27 |
| 160 | 240.6 | 246.7 | 16 | 18 | 178 | 27 |
| 200 | 241.2 | 247.9 | 16.6 | 19.7 | 211 | 27 |


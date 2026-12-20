/** About how tall the marks laid over the photo are (two rows of icons and their padding), in px. */
export const OVERLAY_HEIGHT = 96
/**
 * Moves a fitted photo up so it sits in the middle of the space above the overlay when there is slack for that, and as
 * high as it goes when there is not (a portrait photo then runs under the overlay). `--ratio` is the photo's
 * width / height; the container is a size container, so `cqh`/`cqw` are its own height and width.
 */
export const LIFT = `0 calc(min(${OVERLAY_HEIGHT}px / 2, (100cqh - min(100cqh, 100cqw / var(--ratio))) / 2) * -1)`

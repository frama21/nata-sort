import { describe, expect, it } from "bun:test"

import { AHEAD, NO_TRACK, RUN_GAP_MS } from "../../../constants"
import { navWindow, trackNav } from "../../../helpers"

const all = (n: number) => Array.from({ length: n }, (_, i) => i)

describe("navWindow", () => {
  it("leans forward by default: current, next, previous, then two more ahead", () => {
    expect(navWindow(all(20), 10, "forward")).toEqual([10, 11, 9, 12, 13])
    expect(AHEAD).toBe(3)
  })

  it("flips when the user goes back: current, previous, next, then two more behind", () => {
    expect(navWindow(all(20), 10, "backward")).toEqual([10, 9, 11, 8, 7])
  })

  it("follows the filter: hidden photos are skipped", () => {
    expect(navWindow([2, 5, 6, 9, 12, 15], 6, "forward")).toEqual([6, 9, 5, 12, 15])
    expect(navWindow([2, 5, 6, 9, 12, 15], 6, "backward")).toEqual([6, 5, 9, 2])
  })

  it("can look just one ahead, for photos too big to decode further ahead", () => {
    expect(navWindow(all(20), 10, "forward", 1)).toEqual([10, 11, 9])
    expect(navWindow(all(20), 10, "backward", 1)).toEqual([10, 9, 11])
  })

  it("gives fewer at the ends of the list", () => {
    expect(navWindow(all(3), 0, "forward")).toEqual([0, 1, 2])
    expect(navWindow(all(3), 2, "forward")).toEqual([2, 1])
    expect(navWindow(all(3), 0, "backward")).toEqual([0, 1])
    expect(navWindow([], 4, "forward")).toEqual([4])
  })

  it("works from a current photo that the filter hides", () => {
    expect(navWindow([1, 5, 8], 4, "forward")).toEqual([4, 5, 1, 8])
  })
})

describe("trackNav", () => {
  it("faces forward at once on a step forward, and starts a run", () => {
    expect(trackNav(NO_TRACK, 3, 4, 1000)).toEqual({ direction: "forward", run: 1, last: 1, at: 1000 })
  })

  it("keeps the direction on a single step back, and flips on the second in a row", () => {
    const one = trackNav(NO_TRACK, 5, 4, 1000)
    expect(one.direction).toBe("forward")
    const two = trackNav(one, 4, 3, 1000 + 150)
    expect(two).toMatchObject({ direction: "backward", run: 2, last: -1 })
    expect(trackNav(two, 3, 4, 1400).direction).toBe("forward")
  })

  it("does not count two steps back that are far apart in time as a run", () => {
    const one = trackNav(NO_TRACK, 5, 4, 1000)
    const later = trackNav(one, 4, 3, 1000 + RUN_GAP_MS + 1)
    expect(later).toMatchObject({ direction: "forward", run: 1 })
  })

  it("a single step back keeps a backward direction that was already set", () => {
    const back = trackNav(trackNav(NO_TRACK, 9, 8, 0), 8, 7, 100)
    expect(trackNav(back, 7, 6, 5000).direction).toBe("backward")
  })

  it("a jump keeps the direction and ends the run", () => {
    const back = trackNav(trackNav(NO_TRACK, 9, 8, 0), 8, 7, 100)
    expect(trackNav(back, 7, 40, 200)).toEqual({ ...back, run: 0, last: 0, at: 200 })
    expect(trackNav(back, -1, 3, 300)).toMatchObject({ direction: "backward", run: 0 })
    expect(trackNav(back, 3, -1, 300)).toMatchObject({ direction: "backward", run: 0 })
  })

  it("ignores a move to the same place", () => {
    expect(trackNav(NO_TRACK, 2, 2, 10)).toBe(NO_TRACK)
  })
})

import { describe, expect, it } from "bun:test"
import { stubGlobal } from "@/test/globals"
import { createPreviewPool } from "../../raw-preview-pool"

/** A worker the test answers by hand: `answer` resolves the oldest job it holds, `crash` fires its error event. */
class FakeWorker {
  static made: FakeWorker[] = []
  static throwOnMake = false
  onmessage: ((event: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  jobs: { file: File; maxDim: number }[] = []
  terminated = false
  constructor() {
    if (FakeWorker.throwOnMake) throw new Error("no workers here")
    FakeWorker.made.push(this)
  }
  postMessage(job: { file: File; maxDim: number }) {
    this.jobs.push(job)
  }
  terminate() {
    this.terminated = true
  }
  answer(data: unknown) {
    this.onmessage?.({ data })
  }
}

const file = (name: string) => new File([new Uint8Array([1])], name)
const turn = () => new Promise<void>(resolve => setImmediate(resolve))
const withWorkers = () => {
  FakeWorker.made = []
  FakeWorker.throwOnMake = false
  stubGlobal("Worker", FakeWorker)
}

describe("createPreviewPool", () => {
  it("answers unsupported when there is no Worker", async () => {
    expect(await createPreviewPool(2)(file("a.nef"), 2048)).toBe("unsupported")
  })

  it("sends the file to a worker and gives its answer back", async () => {
    withWorkers()
    const preview = createPreviewPool(2)
    const a = file("a.nef")
    const job = preview(a, 2048)
    await turn()
    expect(FakeWorker.made).toHaveLength(1)
    expect(FakeWorker.made[0].jobs).toEqual([{ file: a, maxDim: 2048 }])
    const answer = { blob: new Blob(["x"]), width: 5000 }
    FakeWorker.made[0].answer(answer)
    expect(await job).toBe(answer)
  })

  it("reuses a worker that is free and starts another only for a job that finds none", async () => {
    withWorkers()
    const preview = createPreviewPool(2)
    const first = preview(file("a.nef"), 512)
    const second = preview(file("b.nef"), 512)
    await turn()
    expect(FakeWorker.made).toHaveLength(2)
    FakeWorker.made[0].answer(null)
    FakeWorker.made[1].answer(null)
    await Promise.all([first, second])
    const third = preview(file("c.nef"), 512)
    await turn()
    expect(FakeWorker.made).toHaveLength(2) // one of the two was free
    expect(FakeWorker.made.flatMap(w => w.jobs)).toHaveLength(3)
    FakeWorker.made.find(w => w.jobs.length === 2)!.answer(null)
    expect(await third).toBeNull()
  })

  it("makes a job wait for a worker when the limit is reached", async () => {
    withWorkers()
    const preview = createPreviewPool(1)
    const first = preview(file("a.nef"), 2048)
    const second = preview(file("b.nef"), 2048)
    await turn()
    expect(FakeWorker.made).toHaveLength(1)
    expect(FakeWorker.made[0].jobs.map(j => j.file.name)).toEqual(["a.nef"])
    FakeWorker.made[0].answer(null)
    await first
    await turn()
    expect(FakeWorker.made[0].jobs.map(j => j.file.name)).toEqual(["a.nef", "b.nef"]) // the same worker takes it
    FakeWorker.made[0].answer("unsupported")
    expect(await second).toBe("unsupported")
  })

  it("lets the main thread take over for good once a worker fails, also for the jobs that waited", async () => {
    withWorkers()
    const preview = createPreviewPool(1)
    const first = preview(file("a.nef"), 2048)
    const waiting = preview(file("b.nef"), 2048)
    await turn()
    FakeWorker.made[0].onerror?.()
    expect(await first).toBe("unsupported")
    expect(await waiting).toBe("unsupported")
    expect(FakeWorker.made[0].terminated).toBe(true)
    expect(await preview(file("c.nef"), 2048)).toBe("unsupported")
    expect(FakeWorker.made).toHaveLength(1)
  })

  it("answers unsupported when a worker cannot be made", async () => {
    withWorkers()
    FakeWorker.throwOnMake = true
    const preview = createPreviewPool(2)
    expect(await preview(file("a.nef"), 2048)).toBe("unsupported")
    FakeWorker.throwOnMake = false
    expect(await preview(file("b.nef"), 2048)).toBe("unsupported") // it does not try again
    expect(FakeWorker.made).toHaveLength(0)
  })
})

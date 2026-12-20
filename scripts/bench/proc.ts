import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

// Process memory of a browser started with `--user-data-dir=<profile>`: PSS in MB, so shared pages are not counted twice.
export const pssMB = (profile: string) => {
  try {
    const rows = execFileSync("ps", ["-e", "-o", "pid=,ppid=,args="], { encoding: "utf8" })
      .split("\n")
      .map(l => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l))
      .filter((m): m is RegExpExecArray => m !== null)
      .map(m => ({ pid: Number(m[1]), ppid: Number(m[2]), args: m[3] }))
    const mine = new Set(rows.filter(r => r.args.includes(profile) && !r.args.includes("--type=")).map(r => r.pid))
    let grew = true
    while (grew) {
      grew = false
      for (const r of rows) {
        if (mine.has(r.pid) || !mine.has(r.ppid)) continue
        mine.add(r.pid)
        grew = true
      }
    }
    let kb = 0
    for (const pid of mine) {
      try {
        const m = /Pss:\s+(\d+) kB/.exec(readFileSync(`/proc/${pid}/smaps_rollup`, "utf8"))
        if (m) kb += Number(m[1])
      } catch {
        // the process ended
      }
    }
    return kb / 1024
  } catch {
    return 0
  }
}

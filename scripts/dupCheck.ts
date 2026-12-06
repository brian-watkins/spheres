// Runs jscpd and prints only the clones that are not in .jscpd-baseline.json.
// jscpd has no option to hide baselined clones, so this reads its JSON report
// and filters on `isNew`. The exit code is jscpd's own (non-zero on new clones).

import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

interface CloneLocation {
  name: string
  start: number
  end: number
}

interface Clone {
  isNew: boolean
  kind: string
  firstFile: CloneLocation
  secondFile: CloneLocation
}

interface Report {
  duplicates: Array<Clone>
}

function location(file: CloneLocation): string {
  return `${file.name}:${file.start}-${file.end}`
}

function describe(clone: Clone): string {
  return `  ${location(clone.firstFile)} ~ ${location(clone.secondFile)} [${clone.kind}]`
}

const outputDir = mkdtempSync(join(tmpdir(), "jscpd-"))

try {
  const result = spawnSync(
    "jscpd",
    ["--reporters", "json", "--output", outputDir, "--no-tips", ...process.argv.slice(2)],
    { encoding: "utf8" },
  )

  if (result.error !== undefined) {
    throw result.error
  }

  const reportPath = join(outputDir, "jscpd-report.json")
  if (!existsSync(reportPath)) {
    process.stderr.write(result.stdout + result.stderr)
    process.exit(result.status ?? 1)
  }

  const report: Report = JSON.parse(readFileSync(reportPath, "utf8"))
  const newClones = report.duplicates.filter((clone) => clone.isNew)
  const acceptedCount = report.duplicates.length - newClones.length

  if (newClones.length > 0) {
    console.log(`New duplicate code (not in .jscpd-baseline.json):`)
    newClones.forEach((clone) => console.log(describe(clone)))
    console.log(`\nRemove the duplication, or run 'npm run dup:baseline' to accept it.`)
  }

  console.log(`${newClones.length} new clones, ${acceptedCount} accepted in baseline`)

  process.exitCode = result.status ?? 1
} finally {
  rmSync(outputDir, { recursive: true, force: true })
}

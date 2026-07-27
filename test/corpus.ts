// Parses a directory of shell scripts and counts the error nodes the grammar
// leaves behind. This is the measurement that decides whether the grammar is
// finished, and it is the one thing about this package that is hard to copy: a
// grammar author usually has their own test cases and nothing else.
//
//   node test/corpus.ts path/to/shell/scripts
//
// No corpus ships with the package. Ours is 754 scripts from Rosetta Code,
// which are CC BY-SA and cannot be redistributed under this package's licence,
// so point the script at your own directory. Files are grouped by their parent
// directory, so putting zsh in one subdirectory and POSIX sh in another tells
// you which of the two is dragging the total down.

import {parser} from "../dist/index.js"
import {readdirSync, readFileSync, statSync} from "fs"
import {basename, dirname, join} from "path"

const root = process.argv[2]
if (!root) {
  console.error("usage: node test/corpus.ts <directory of shell scripts>")
  process.exit(1)
}

const extensions = [".sh", ".bash", ".ksh", ".zsh", ".command"]

function shellFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return shellFiles(path)
    return extensions.some(e => entry.endsWith(e)) ? [path] : []
  })
}

interface Failure {
  file: string
  errors: number
  line: number
  text: string
}

const files = shellFiles(root)
const failures: Failure[] = []
const groups = new Map<string, {files: number; clean: number}>()
let totalErrors = 0,
  totalBytes = 0,
  clean = 0

const started = Date.now()

for (const file of files) {
  const source = readFileSync(file, "utf8")
  totalBytes += source.length
  const tree = parser.parse(source)
  let errors = 0,
    firstAt = -1
  tree.iterate({
    enter(node) {
      if (node.type.isError) {
        errors++
        if (firstAt < 0) firstAt = node.from
      }
    }
  })
  totalErrors += errors

  const key = basename(dirname(file))
  const group = groups.get(key) ?? {files: 0, clean: 0}
  group.files++
  groups.set(key, group)

  if (!errors) {
    clean++
    group.clean++
  } else {
    const lineStart = source.lastIndexOf("\n", firstAt) + 1
    let lineEnd = source.indexOf("\n", firstAt)
    if (lineEnd < 0) lineEnd = source.length
    failures.push({
      file,
      errors,
      line: source.slice(0, firstAt).split("\n").length,
      text: source.slice(lineStart, lineEnd).trim().slice(0, 100)
    })
  }
}

const elapsed = (Date.now() - started) / 1000

failures.sort((a, b) => a.errors - b.errors)
for (const f of failures.slice(0, Number(process.env.SHOW ?? 25))) {
  console.log(`${f.file}:${f.line}  (${f.errors} error${f.errors == 1 ? "" : "s"})`)
  console.log(`    ${f.text}`)
}

console.log()
for (const [name, g] of [...groups].sort((a, b) => b[1].files - a[1].files)) {
  console.log(
    `  ${name.padEnd(20)} ${String(g.clean).padStart(5)} / ${String(g.files).padEnd(5)} clean  ${((g.clean / g.files) * 100).toFixed(2)}%`
  )
}

console.log()
console.log(`  ${files.length} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB in ${elapsed.toFixed(1)}s`)
console.log(`  ${clean} clean (${((clean / files.length) * 100).toFixed(2)}%), ${totalErrors} error nodes`)

import {cshParser} from "../dist/index.js"
import {fileTests} from "@lezer/generator/test"
import {readdirSync, readFileSync} from "fs"
import {fileURLToPath} from "url"
import {dirname, join} from "path"
import {test} from "node:test"

// The C shell has a grammar of its own, so its tests sit in a directory of
// their own and the sh ones next door stay a list of files.
const here = join(dirname(fileURLToPath(import.meta.url)), "csh")

for (const file of readdirSync(here).filter(f => f.endsWith(".txt"))) {
  const contents = readFileSync(join(here, file), "utf8")
  for (const {name, run} of fileTests(contents, file)) {
    test(`csh/${file}: ${name}`, () => run(cshParser))
  }
}

// Prints the tree for a snippet, for looking at a grammar change by hand.
//
//   node dbg.mjs 'echo "$HOME"/bin'
//   node dbg.mjs -f script.sh
//
// Error nodes are marked with a `!`, and the text each node covers is shown
// beside it.
import {parser} from "./dist/index.js"
import {readFileSync} from "fs"

const args = process.argv.slice(2)
const source = args[0] == "-f" ? readFileSync(args[1], "utf8") : args.join(" ")
const tree = parser.parse(source)

let depth = 0
tree.iterate({
  enter(node) {
    const text = source.slice(node.from, node.to).replace(/\n/g, "\\n")
    const mark = node.type.isError ? "!" : " "
    console.log(`${mark} ${"  ".repeat(depth)}${node.name} ${JSON.stringify(text.slice(0, 60))}`)
    depth++
  },
  leave() {
    depth--
  }
})

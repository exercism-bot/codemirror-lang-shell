// These check which options the completion offers at a given place. The `|`
// in each snippet marks the cursor.

import {test} from "node:test"
import assert from "node:assert"
import {bash} from "../dist/index.js"
import {EditorState} from "@codemirror/state"
import {ensureSyntaxTree} from "@codemirror/language"
import {CompletionContext} from "@codemirror/autocomplete"
import type {CompletionResult, CompletionSource} from "@codemirror/autocomplete"

function complete(code: string, explicit = false) {
  const pos = code.indexOf("|")
  const doc = code.slice(0, pos) + code.slice(pos + 1)
  let state = EditorState.create({doc, selection: {anchor: pos}, extensions: [bash()]})
  // EditorState.create only parses for a short time. Finish the parse, and
  // update the state so that syntaxTree(state) returns the finished tree.
  ensureSyntaxTree(state, state.doc.length, 5000)
  state = state.update({}).state
  const context = new CompletionContext(state, pos, explicit)
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos)
  const labels: string[] = []
  for (const source of sources) {
    const result = source(context) as CompletionResult | null
    if (result) for (const option of result.options) labels.push(option.label)
  }
  return labels
}

function offers(code: string, ...labels: string[]) {
  const found = complete(code)
  for (const label of labels)
    assert.ok(found.includes(label), `${label} not offered in ${JSON.stringify(code)}: ${found.join(", ")}`)
}

function omits(code: string, ...labels: string[]) {
  const found = complete(code)
  for (const label of labels) assert.ok(!found.includes(label), `${label} offered in ${JSON.stringify(code)}`)
}

test("builtins, commands and keywords are offered", () => {
  offers("ec|", "echo", "printf", "read", "local", "declare", "shift", "grep", "done")
})

test("snippets are offered", () => {
  const found = complete("i|")
  assert.ok(found.filter(l => l == "if").length >= 3, "expected the if, if/else and if/elif/else snippets")
  offers("f|", "function", "for")
  offers("w|", "while")
  offers("c|", "case")
  offers("[|", "[[ ]]")
  offers("(|", "(( ))")
})

test("functions are offered everywhere", () => {
  offers("main() {\n  hel|\n}\nhelper() { :; }", "helper", "main")
  offers('greet() { echo hi; }\ngr|', "greet")
})

test("variables are offered after $ and ${", () => {
  offers("count=1\necho $c|", "count")
  offers("count=1\necho ${c|}", "count")
  offers("count=1\necho ${#c|}", "count")
  offers('count=1\necho "total: $c|"', "count")
  offers("echo $|", "1", "@", "#", "?", "RANDOM")
  offers("echo $|", "(( ))", "( )")
})

test("only variables are offered after $", () => {
  omits("greet() { :; }\necho $g|", "greet", "grep")
})

test("a local is offered only inside its function", () => {
  offers("f() {\n  local total=0 n\n  echo $|\n}\ng() {\n  echo $x\n}", "total", "n")
  omits("f() {\n  local total=0 n\n  echo $x\n}\ng() {\n  echo $|\n}", "total", "n")
  omits("f() {\n  local total=0 n\n}\necho $|", "total", "n")
})

test("a global set inside a function is offered everywhere", () => {
  offers("f() {\n  result=1\n}\necho $|", "result")
})

test("an assignment to a local stays local", () => {
  omits("f() {\n  local x\n  x=1\n}\necho $|", "x")
})

test("declare at the top level is global", () => {
  offers("declare -A map=()\nf() {\n  echo ${|}\n}", "map")
})

test("loop variables and read targets are offered", () => {
  offers("for word in a b; do\n  echo $w|\ndone", "word")
  offers("while IFS= read -r line rest; do\n  echo $|\ndone", "line", "rest")
  offers("read -ra parts <<< \"$1\"\necho ${|}", "parts")
  offers("mapfile -t lines < f\necho ${|}", "lines")
})

test("variables are offered inside arithmetic without a $", () => {
  offers("total=0\n(( to| += 1 ))", "total")
  offers("n=3\necho $(( n| * 2 ))", "n")
  omits("n=3\necho $(( n| * 2 ))", "echo", "if")
})

test("names are offered inside a command substitution", () => {
  offers("helper() { :; }\nx=$(hel|)", "helper", "echo")
})

test("nothing is offered inside comments or single quotes", () => {
  assert.deepEqual(complete("count=1\n# ec|"), [])
  assert.deepEqual(complete("count=1\necho 'ec|'"), [])
  assert.deepEqual(complete("count=1\necho '$c|'"), [])
})

test("keywords are not offered inside double quotes", () => {
  omits('echo "ec|"', "echo")
})

test("the name being typed is not offered as a completion of itself", () => {
  omits("cou|=1", "cou")
  omits("local tot|", "tot")
})

// The grammar tests prove the tree is right. These prove the things a tree is
// for: that the highlighter attaches tags to it, that the indenter knows where
// a loop body sits, and that a group folds. A styleTags entry naming a node
// that does not exist is the classic silent failure here, so it is worth a test
// that looks at the classes rather than at the tree.

import {test} from "node:test"
import assert from "node:assert"
import {shell, shellLanguage} from "../dist/index.js"
import {highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"
import {EditorState} from "@codemirror/state"
import {getIndentation, foldable} from "@codemirror/language"

const probe = tagHighlighter([
  {tag: t.controlKeyword, class: "controlKeyword"},
  {tag: t.definitionKeyword, class: "definitionKeyword"},
  {tag: t.string, class: "string"},
  {tag: t.special(t.string), class: "specialString"},
  {tag: t.escape, class: "escape"},
  {tag: t.regexp, class: "regexp"},
  {tag: t.number, class: "number"},
  {tag: t.lineComment, class: "comment"},
  {tag: t.function(t.definition(t.variableName)), class: "functionDefinition"},
  {tag: t.function(t.variableName), class: "functionCall"},
  {tag: t.definition(t.variableName), class: "definition"},
  {tag: t.special(t.variableName), class: "specialVariable"},
  {tag: t.variableName, class: "variableName"},
  {tag: t.controlOperator, class: "control"},
  {tag: t.logicOperator, class: "logic"},
  {tag: t.updateOperator, class: "update"},
  {tag: t.arithmeticOperator, class: "arithmetic"},
  {tag: t.compareOperator, class: "compare"}
])

function classesFor(code: string) {
  const tree = shellLanguage.parser.parse(code)
  const found: Array<[string, string]> = []
  highlightTree(tree, probe, (from, to, classes) => found.push([code.slice(from, to), classes]))
  return found
}

function has(code: string, text: string, cls: string) {
  const found = classesFor(code)
  const hit = found.find(([slice]) => slice === text)
  assert.ok(hit, `nothing highlighted for ${JSON.stringify(text)} in ${JSON.stringify(code)}`)
  assert.ok(
    hit![1].split(" ").includes(cls),
    `${JSON.stringify(text)} got ${hit![1]}, expected to include ${cls}`
  )
}

test("keywords, strings and comments carry tags", () => {
  has("if x; then y; fi", "if", "controlKeyword")
  has("for f in a; do :; done", "for", "controlKeyword")
  has("function f { :; }", "function", "definitionKeyword")
  has('echo "hi"', '"hi"', "string")
  has("echo 'hi'", "'hi'", "string")
  has("# a note\necho", "# a note", "comment")
})

test("a name is tagged by what it is being used as", () => {
  has("echo hi", "echo", "functionCall")
  has("f() { :; }", "f", "functionDefinition")
  has("x=1", "x=", "definition")
  has("for f in a; do :; done", "f", "definition")
})

test("an expansion is a variable wherever it is written", () => {
  has("echo $HOME", "$HOME", "variableName")
  has("echo ${HOME}", "HOME", "variableName")
  has('echo "$HOME"', "$HOME", "variableName")
  has("echo ${@}", "@", "specialVariable")
})

test("a redirection is told from a comparison", () => {
  has("echo a > f", ">", "control")
  has("a | b", "|", "control")
  has("a && b", "&&", "logic")
  has("[[ $a == b ]]", "==", "compare")
})

test("arithmetic is numbers and operators, and a word is neither", () => {
  has("echo $((1 + 2))", "1", "number")
  has("echo $((1 + 2))", "+", "arithmetic")
  has("(( i++ ))", "++", "update")
  // Outside arithmetic there are no numbers, because the shell has no numbers.
  const plain = classesFor("echo 42")
  assert.ok(
    !plain.some(([, cls]) => cls.split(" ").includes("number")),
    "`echo 42` passes a word, not a number"
  )
})

test("a backtick is one token, and what it holds is parsed anyway", () => {
  has("echo `date -u`", "date", "functionCall")
  has("x=`grep -c '^a' f`", "'^a'", "string")
  has("echo `wc -l < $f`", "$f", "variableName")
})

test("a heredoc body and a match pattern are marked as their own", () => {
  has("cat <<EOF\nbody\nEOF\n", "body\nEOF\n", "specialString")
  has("[[ $s =~ ^a+$ ]]", "^a+$", "regexp")
})

function indentAt(code: string, pos: number) {
  const state = EditorState.create({doc: code, extensions: [shell()]})
  return getIndentation(state, pos)
}

test("a loop body indents and its `done` comes back out", () => {
  const code = "for f in a; do\n\ndone\n"
  assert.equal(indentAt(code, code.indexOf("\n\n") + 1), 2)
  assert.equal(indentAt(code, code.indexOf("done")), 0)
})

test("a conditional indents and its `fi` comes back out", () => {
  const code = "if x; then\n\nfi\n"
  assert.equal(indentAt(code, code.indexOf("\n\n") + 1), 2)
  assert.equal(indentAt(code, code.indexOf("fi")), 0)
})

test("a group folds", () => {
  const code = "f() {\n  echo a\n  echo b\n}\n"
  const state = EditorState.create({doc: code, extensions: [shell()]})
  const range = foldable(state, 0, code.indexOf("\n"))
  assert.ok(range, "the group should be foldable")
  assert.equal(range!.to, code.indexOf("}"))
})

test("a do group folds", () => {
  const code = "for f in a; do\n  echo a\ndone\n"
  const state = EditorState.create({doc: code, extensions: [shell()]})
  const range = foldable(state, 0, code.indexOf("\n"))
  assert.ok(range, "the loop body should be foldable")
  assert.equal(range!.to, code.indexOf("done"))
})

test("a conditional folds from its `then`", () => {
  const code = "if [[ -n $x ]]; then\n  echo a\nelse\n  echo b\nfi\n"
  const state = EditorState.create({doc: code, extensions: [shell()]})
  const range = foldable(state, 0, code.indexOf("\n"))
  assert.ok(range, "the conditional should be foldable")
  assert.equal(range!.from, code.indexOf("then") + 4)
  assert.equal(range!.to, code.indexOf("fi\n"))
})

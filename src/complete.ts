import {syntaxTree} from "@codemirror/language"
import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  snippetCompletion
} from "@codemirror/autocomplete"
import {SyntaxNode, Tree} from "@lezer/common"
import {EditorState} from "@codemirror/state"

/// Snippets for the constructs people type most: functions, conditionals,
/// loops, `case`, the `[[ ]]` test and arithmetic.
export const snippets: readonly Completion[] = [
  snippetCompletion("${name}() {\n\t${}\n}", {label: "function", detail: "definition", type: "keyword"}),
  snippetCompletion("if ${condition}; then\n\t${}\nfi", {label: "if", detail: "block", type: "keyword"}),
  snippetCompletion("if ${condition}; then\n\t${}\nelse\n\t${}\nfi", {
    label: "if",
    detail: "/ else block",
    type: "keyword"
  }),
  snippetCompletion("if ${condition}; then\n\t${}\nelif ${condition}; then\n\t${}\nelse\n\t${}\nfi", {
    label: "if",
    detail: "/ elif / else block",
    type: "keyword"
  }),
  snippetCompletion("elif ${condition}; then\n\t${}", {label: "elif", detail: "branch", type: "keyword"}),
  snippetCompletion("for ${item} in ${list}; do\n\t${}\ndone", {label: "for", detail: "in loop", type: "keyword"}),
  snippetCompletion("for (( ${i} = 0; ${i} < ${n}; ${i}++ )); do\n\t${}\ndone", {
    label: "for",
    detail: "(( )) loop",
    type: "keyword"
  }),
  snippetCompletion("while ${condition}; do\n\t${}\ndone", {label: "while", detail: "loop", type: "keyword"}),
  snippetCompletion("while IFS= read -r ${line}; do\n\t${}\ndone", {
    label: "while",
    detail: "read loop",
    type: "keyword"
  }),
  snippetCompletion("until ${condition}; do\n\t${}\ndone", {label: "until", detail: "loop", type: "keyword"}),
  snippetCompletion("case ${word} in\n\t${pattern})\n\t\t${}\n\t\t;;\n\t*)\n\t\t;;\nesac", {
    label: "case",
    detail: "statement",
    type: "keyword"
  }),
  snippetCompletion("[[ ${condition} ]]", {label: "[[ ]]", detail: "test", type: "keyword"}),
  snippetCompletion("(( ${expression} ))", {label: "(( ))", detail: "arithmetic", type: "keyword"}),
  snippetCompletion("$(( ${expression} ))", {label: "$(( ))", detail: "arithmetic", type: "keyword"}),
  snippetCompletion("$(${command})", {label: "$( )", detail: "command substitution", type: "keyword"})
]

// After a `$` the snippets above are offered without their `$`, so typing
// `$` and picking one gives the same text.
const dollarSnippets: readonly Completion[] = [
  snippetCompletion("(( ${expression} ))", {label: "(( ))", detail: "arithmetic", type: "keyword"}),
  snippetCompletion("(${command})", {label: "( )", detail: "command substitution", type: "keyword"})
]

const keywords = "then else fi do done esac in function select time"
  .split(" ")
  .map(label => ({label, type: "keyword"}))

// The shell's builtin commands. These change the shell itself, so a `man`
// page for them is hard to find.
export const builtins = [
  "alias", "bg", "bind", "break", "builtin", "caller", "cd", "command", "compgen",
  "complete", "continue", "declare", "dirs", "disown", "echo", "enable", "eval",
  "exec", "exit", "export", "false", "fc", "fg", "getopts", "hash", "help",
  "history", "jobs", "kill", "let", "local", "logout", "mapfile", "popd",
  "printf", "pushd", "pwd", "read", "readarray", "readonly", "return", "set",
  "shift", "shopt", "source", "suspend", "test", "times", "trap", "true", "type",
  "typeset", "ulimit", "umask", "unalias", "unset", "wait"
]

// Programs that scripts call most often.
export const commands = [
  "awk", "basename", "bc", "cat", "column", "cp", "cut", "date", "diff",
  "dirname", "env", "expr", "find", "fold", "grep", "head", "ls", "mkdir", "mv",
  "paste", "rev", "rm", "sed", "seq", "sleep", "sort", "tail", "tee", "touch",
  "tr", "uniq", "wc", "xargs"
]

// The variables the shell sets, which cannot be guessed from the language.
export const shellVariables = [
  "BASH", "BASH_REMATCH", "BASH_SOURCE", "BASH_VERSION", "BASHPID", "EUID",
  "FUNCNAME", "GROUPS", "HOME", "HOSTNAME", "IFS", "LANG", "LINENO", "OLDPWD",
  "OPTARG", "OPTIND", "PATH", "PIPESTATUS", "PPID", "PS1", "PS2", "PWD",
  "RANDOM", "REPLY", "SECONDS", "SHELL", "SHLVL", "TMPDIR", "UID", "USER"
]

// The positional and special parameters, offered after `$` and `${`.
const parameters: readonly Completion[] = [
  ..."123456789".split("").map(label => ({label, type: "variable", detail: "positional parameter"})),
  {label: "@", type: "variable", detail: "all arguments"},
  {label: "*", type: "variable", detail: "all arguments as one word"},
  {label: "#", type: "variable", detail: "number of arguments"},
  {label: "?", type: "variable", detail: "last exit status"},
  {label: "0", type: "variable", detail: "script name"},
  {label: "$", type: "variable", detail: "process id"},
  {label: "!", type: "variable", detail: "last background process id"}
]

const wordOptions: readonly Completion[] = [
  ...snippets,
  ...keywords,
  ...builtins.map(label => ({label, type: "function", detail: "builtin"})),
  ...commands.map(label => ({label, type: "function", detail: "command"}))
]

const variableOptions: readonly Completion[] = shellVariables.map(label => ({label, type: "constant"}))

interface Definition {
  label: string
  type: "function" | "variable"
  // Where the name is written, so the word being typed is not offered as a
  // completion of itself.
  at: number
  to: number
  // The name can be used from `scopeFrom` up to `scopeTo`.
  scopeFrom: number
  scopeTo: number
}

const cache = new WeakMap<Tree, Definition[]>()

function text(state: EditorState, node: SyntaxNode) {
  return state.sliceDoc(node.from, node.to)
}

const nameAtStart = /^[A-Za-z_][A-Za-z0-9_]*/

function nameOf(state: EditorState, node: SyntaxNode) {
  const match = nameAtStart.exec(text(state, node))
  return match ? match[0] : null
}

function functionAround(node: SyntaxNode | null) {
  for (let n = node?.parent; n; n = n.parent) if (n.name == "FunctionDefinition") return n
  return null
}

function commandName(state: EditorState, command: SyntaxNode) {
  const name = command.getChild("CommandName")
  return name ? text(state, name) : null
}

// The variables `read` and `mapfile` set. A flag that takes a value skips
// the next word, and `read -a arr` names an array.
function readTargets(state: EditorState, command: SyntaxNode, builtin: string) {
  const words = command.getChildren("Word")
  const targets: SyntaxNode[] = []
  const valueFlags = builtin == "read" ? "dinNptu" : "dnOsuCc"
  for (let i = 0; i < words.length; i++) {
    const word = text(state, words[i])
    if (word.startsWith("-") && word.length > 1) {
      const last = word[word.length - 1]
      if (builtin == "read" && last == "a" && words[i + 1]) targets.push(words[++i])
      else if (valueFlags.includes(last)) i++
      continue
    }
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(word)) targets.push(words[i])
  }
  if (builtin != "read") return targets.slice(-1)
  return targets
}

function gather(state: EditorState, tree: Tree): Definition[] {
  const cached = cache.get(tree)
  if (cached) return cached
  const end = state.doc.length
  const definitions: Definition[] = []
  // A name set without `local` is global, unless the function it is set in
  // declared it local. Those are settled once the whole tree is read.
  const assigned: {name: string; node: SyntaxNode; fn: SyntaxNode | null}[] = []
  const locals = new Map<number, Set<string>>()

  const local = (name: string, node: SyntaxNode, fn: SyntaxNode) => {
    let names = locals.get(fn.from)
    if (!names) locals.set(fn.from, (names = new Set()))
    names.add(name)
    definitions.push({label: name, type: "variable", at: node.from, to: node.to, scopeFrom: node.from, scopeTo: fn.to})
  }
  const assign = (node: SyntaxNode, name: string | null) => {
    if (name) assigned.push({name, node, fn: functionAround(node)})
  }

  tree.iterate({
    enter: ref => {
      const node = ref.node
      switch (node.name) {
        case "FunctionDefinition": {
          const name = node.getChild("FunctionName")
          if (name)
            definitions.push({
              label: text(state, name),
              type: "function",
              at: name.from,
              to: name.to,
              scopeFrom: 0,
              scopeTo: end
            })
          break
        }
        case "SimpleCommand": {
          const builtin = commandName(state, node)
          if (builtin == "read" || builtin == "mapfile" || builtin == "readarray") {
            for (const target of readTargets(state, node, builtin)) assign(target, text(state, target))
            break
          }
          if (builtin == "getopts") {
            const words = node.getChildren("Word")
            if (words[1]) assign(words[1], nameOf(state, words[1]))
            break
          }
          const fn = functionAround(node)
          const isLocal = (builtin == "local" || builtin == "declare" || builtin == "typeset") && fn
          for (let child = node.firstChild; child; child = child.nextSibling) {
            if (child.name != "Assignment" && child.name != "VariableName") continue
            const target = child.name == "Assignment" ? child.getChild("AssignName") : child
            if (!target) continue
            const name = nameOf(state, target)
            if (!name) continue
            if (isLocal) local(name, target, fn!)
            else assign(target, name)
          }
          break
        }
        case "ForStatement":
        case "SelectStatement":
          for (const name of node.getChildren("VariableName")) assign(name, nameOf(state, name))
          break
        case "ArithAssignment": {
          const target = node.firstChild
          if (target?.name == "ArithVariable" && target.firstChild?.name != "SimpleExpansion")
            assign(target, nameOf(state, target))
          break
        }
      }
    }
  })

  for (const {name, node, fn} of assigned) {
    // A function's locals are found anywhere in its body, so `x=1` before a
    // later `local x` still counts as local. This is close enough for
    // completion, and a script that does it has a bug anyway.
    let owner = fn
    while (owner && !locals.get(owner.from)?.has(name)) owner = functionAround(owner)
    definitions.push({
      label: name,
      type: "variable",
      at: node.from,
      to: node.to,
      scopeFrom: owner ? owner.from : 0,
      scopeTo: owner ? owner.to : end
    })
  }
  cache.set(tree, definitions)
  return definitions
}

function namesAt(context: CompletionContext, kind: "variable" | "any"): Completion[] {
  const definitions = gather(context.state, syntaxTree(context.state))
  const options: Completion[] = []
  const seen = new Set<string>()
  for (const d of definitions) {
    if (kind == "variable" && d.type != "variable") continue
    if (d.scopeFrom > context.pos || d.scopeTo < context.pos || seen.has(d.label)) continue
    // The name being typed is not a completion of itself.
    if (d.at <= context.pos && d.to >= context.pos) continue
    seen.add(d.label)
    options.push({label: d.label, type: d.type})
  }
  return options
}

// Nothing is offered inside these: they are text the shell does not expand.
const quiet = new Set(["Comment", "RawString", "AnsiString", "HeredocBody", "Regex", "Escape"])

const arithmetic = new Set([
  "ArithmeticExpansion",
  "ArithmeticCommand",
  "ArithmeticForStatement",
  "ArithSubscript"
])

function where(node: SyntaxNode, pos: number) {
  let inString = false
  for (let n: SyntaxNode | null = node; n; n = n.parent) {
    if (quiet.has(n.name)) return "quiet"
    if (n.name == "String") inString = true
    // A command substitution is commands again, wherever it stands.
    if (n.name == "CommandSubstitution" && n.from + 2 <= pos) break
    // An index into an array is arithmetic, and the rest of an expansion is
    // text with expansions in it.
    if (n.name == "Subscript") return "arith"
    if (n.name == "ParameterExpansion" && n.from + 2 <= pos) return "string"
    if (arithmetic.has(n.name)) return "arith"
  }
  return inString ? "string" : "word"
}

/// Completes the names declared in the file and the shell's own variables.
/// After `$` or `${` it offers variables and the positional parameters, and
/// inside `(( ))` and `$(( ))` the variables. Functions are offered
/// everywhere, and a variable set with `local` or `declare` inside a function
/// only inside that function.
export const localCompletionSource: CompletionSource = context => {
  const inner = syntaxTree(context.state).resolveInner(context.pos, -1)
  const place = where(inner, context.pos)
  if (place == "quiet") return null

  const braced = context.matchBefore(/\$\{[#!]?\w*$/)
  if (braced) {
    const from = context.pos - /\w*$/.exec(braced.text)![0].length
    return {
      from,
      options: [...namesAt(context, "variable"), ...variableOptions, ...parameters],
      validFor: /^\w*$/
    }
  }
  const dollar = context.matchBefore(/\$\w*$/)
  if (dollar) {
    return {
      from: dollar.from + 1,
      options: [...namesAt(context, "variable"), ...variableOptions, ...parameters, ...dollarSnippets],
      validFor: /^\w*$/
    }
  }
  if (place == "string") return null

  const word = context.matchBefore(/[A-Za-z_]\w*$/)
  if (!word && !context.explicit) return null
  const from = word ? word.from : context.pos
  if (place == "arith")
    return {from, options: [...namesAt(context, "variable"), ...variableOptions], validFor: /^\w*$/}
  return {from, options: namesAt(context, "any"), validFor: /^\w*$/}
}

/// Keywords, snippets, builtins and common commands. It offers them where a
/// word is being typed, and nothing after `$`, inside arithmetic, or inside
/// strings and comments.
export const shellKeywordCompletion: CompletionSource = context => {
  const inner = syntaxTree(context.state).resolveInner(context.pos, -1)
  if (where(inner, context.pos) != "word") return null
  if (context.matchBefore(/\$\{?[#!]?\w*$/)) return null
  const word = context.matchBefore(/(\[\[?|\(\(?|[A-Za-z_]\w*)$/)
  if (!word && !context.explicit) return null
  return {
    from: word ? word.from : context.pos,
    options: [...wordOptions, ...variableOptions],
    validFor: /^(\[\[?|\(\(?|\w*)$/
  }
}

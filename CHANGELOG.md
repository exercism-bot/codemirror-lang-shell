## Unreleased (Exercism fork)

Published as `@exercism/codemirror-lang-shell`.

### New features

Completion offers the names declared in the file, each only where it is in
scope: functions, variables, loop variables, the targets of `read` and
`mapfile`, and the names after `local` and `declare`. After `$` and `${` it
offers variables and the positional parameters.

Snippets for functions, `if` with `else` and `elif`, both `for` loops,
`while`, `until`, `case`, `[[ ]]`, `(( ))`, `$(( ))` and `$( )`.

The names after `local`, `declare`, `typeset`, `readonly` and `export` are
definitions in the tree.

An `if` folds from its `then`.

`bash()` is `shell()` under the shell's usual name.

### Bug fixes

A quoted piece inside a `=~` pattern keeps its spaces: `[[ $s =~ [$' \t'] ]]`.

A closing word may follow a compound command with no `;`: `then { exit; } fi`.

Pieces that touch inside arithmetic are one operand, `$((0x$hex))`, and an
operator may be held in a variable, `$((a $op b))`.

An extended pattern may start in the middle of a word: `?(.+([0-9]))`.

## 0.6.0 (2026-08-27)

### New features

zsh lets the body of an `if`, an `elif`, an `else` or a `do` be empty, where
every other shell wants a command in it. A branch commented out rather than
deleted is what that looks like in a file people keep, and the grammar read the
`fi` after one as a command and then took the rest of the file for the body.
This was the largest single thing wrong with the parse: ninety files failed on
it and each of them failed at its last line.

zsh asks an array a question with a subscript flag, `$widgets[(I)$name]`, and
arithmetic now reads one. A `$name` inside `(( ))` may be subscripted at all,
which it could not be before; only a bare name and `$+name` could.

### Bug fixes

A case pattern may be broken across lines. `--a=*|\` and the next line's
`--b=*)` are one pattern of two words, and the backslash was being read as a
piece of the word after the `|` rather than as the space it is. A backslash
joins two lines wherever what precedes it does not already end a word.

The pattern after `=~` keeps a space written `\ `, and every space inside a
group. bash reads a parenthesis there as the regular expression's own, so
`[[ $l =~ ^(.*\ -F)\ *([^ ]*)$ ]]` is one pattern rather than four words.

### The corpus

`tools/shell-oracle.sh` is the shells themselves used as an oracle. A `.sh`, a
`.bash` and a `.zsh` are three languages sharing an extension, so a file is
turned down only where `bash -n`, `zsh -n` and `sh -n` all refuse it. That is
272 of 19626, and what goes is not a shell disagreeing with the grammar: it is
the self-extracting installer with a C program after its last line, the
terminal session saved with the prompt still in it, the template with `{{ }}`
where a word belongs.

19626 published scripts read 95.35% clean before any of this. The 19354 the
shells will parse read 97.16% after it.

## 0.3.0 (2026-08-13)

### New features

More of zsh, measured against 6697 shell scripts published by their authors
rather than the corpus of small task scripts the earlier releases were written on. That
corpus went from 93.98% to 96.86% clean.

`(( $+commands[git] ))` is how a script says it has a program, and it was the
largest single thing this grammar could not read. `&|` backgrounds a command and
disowns it, and `>!` writes past `noclobber` on any of the writing forms, so
`&>>!` is an operator too.

A function may have no name. `() { ... } "$@"` defines one and runs it where it
stands, which is how a plugin keeps its variables to itself.

An expansion may apply a flag to a value it does not name: `${(%):-%N}` asks the
prompt machinery for the name of the running script, and `${(f)"$(git remote)"}`
splits what a command printed into lines. `${~var}` reads what comes out as a
pattern, and a glob qualifier may be written as the flag `(#qN)`.

`${x@Q}` and `${!prefix@}` are bash's, and are read now as well.

## 0.2.2 (2026-08-06)

The repository link, which npm renders as a link and a browser cannot follow
with `git+` in front of it.

## 0.2.1 (2026-07-29)

A line in the README saying what this was written for, and a link to the
platform it was written for. Nothing in the code changed.

## 0.2.0 (2026-07-27)

### New features

`shell()` takes the name of a shell. `"sh"`, `"bash"`, `"zsh"` and `"ksh"` are
all the one grammar; `"csh"`, `"tcsh"` and `"fish"` each have their own. `csh()`
and `fish()` are the same thing said shorter.

The shell grammar reads zsh: the expansion flags in `${(kv@)h}`, an expansion
whose name is another expansion, `$#array`, several names in one `for`, a list
in parentheses, the short forms that drop the `do` and the `then`, and the
qualifier in `*.txt(D)`. There is no dialect switch, the way this package's AWK
grammar reads gawk.

It reads ksh93's compound types too. Which of an array and a compound value a
`=(` opens is decided by looking for a `;` inside it, since that is a syntax
error in one and the punctuation between two commands in the other.

The C shell has a grammar of its own, `cshLanguage`, with the expression
language `if`, `while` and `@` take, the switch and foreach statements, `set`
and `setenv`, and the modifiers a variable is hung with. It is not a dialect of
the shell command language and is not read as one.

fish has a grammar of its own too, `fishLanguage`. It is the shortest of the
three: fish threw out word splitting, heredocs, `${}`, backticks and the
subshell, and gave every block the same `end`. What it added is a `[` that
opens a subscript where it touches a word and names the test command where it
does not.

The corpus of 754 small task scripts now parses 93.50% clean, up from
90.58%. 12 of its 13 csh files parse clean under the csh grammar, and all 21
fish files under the fish one.

## 0.1.0 (2026-07-27)

### First release

Shell language support: a Lezer grammar covering the POSIX shell command
language with the bash extensions, plus highlighting, folding, indentation and
completion.

CodeMirror has a shell mode in `@codemirror/legacy-modes`, and it is a stream
tokenizer with a word list. It has no tree, so an editor using it gets no
folding, no indentation and no structural selection. It also reads `echo a=b`
as an assignment, and the `done` in `while true; do echo done; done` as the end
of the loop rather than as the word the loop prints.

A backtick substitution is read as one token, because the character that opens
it is the character that closes it; the commands inside are parsed by handing
that range back to the same parser.

The grammar was developed against 754 small shell task scripts from a public code-sample site, of which
90.58% parse with no error node. Most of the rest are csh, zsh, `rc`, ksh93
compound types, or terminal sessions saved with the prompt still in them.

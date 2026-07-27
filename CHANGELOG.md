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

The grammar was developed against 754 shell scripts from Rosetta Code, of which
90.58% parse with no error node. Most of the rest are csh, zsh, `rc`, ksh93
compound types, or terminal sessions saved with the prompt still in them.

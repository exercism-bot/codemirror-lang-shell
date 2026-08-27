#!/bin/sh
# The shells themselves as a syntax oracle, for `lezer-survey clean`.
#
# A `.sh`, a `.bash` and a `.zsh` are three languages that share an extension,
# and a construct one of them reserves is ordinary in another, so a file is
# turned down only where every shell here refuses to read it. `-n` parses and
# runs nothing.
#
# What this catches is not a shell that disagrees with the grammar. It is the
# file that was never a script: the self-extracting installer with a C program
# after its last line, the terminal session saved with the prompt still in it,
# the template with `{{ }}` where a word belongs.
set -u
file=$1
last=
for shell in bash zsh sh; do
  last=$("$shell" -n "$file" 2>&1) && exit 0
done
printf '%s\n' "$last"
exit 1

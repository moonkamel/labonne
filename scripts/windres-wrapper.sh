#!/usr/bin/env bash
# windres repasse ses options par un shell : une macro du type -DALLOCA_H=<malloc.h>
# y devient une redirection. Ces macros ne servent pas aux fichiers .rc, on les retire.
args=()
while [ $# -gt 0 ]; do
	if [[ "$1" == -D && "${2:-}" == *'<'* ]]; then shift 2; continue; fi
	if [[ "$1" == -D*'<'* ]]; then shift; continue; fi
	args+=("$1"); shift
done
exec i686-w64-mingw32-windres "${args[@]}"

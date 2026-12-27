#!/usr/bin/env bash
# Compile le nouveau rendu pour Windows : out/ref_nsr.dll (moteur de versions.env + tools/essai-rendu/ref_nsr.patch).
# Prérequis : mingw-w64 et work/sdl-mingw (scripts/build-xash.sh win32).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ -d "$ROOT/work/xash" ] || "$ROOT/scripts/fetch.sh" xash
[ -d "$ROOT/work/sdl-mingw" ] || { echo "Lancez d'abord scripts/build-xash.sh win32" >&2; exit 1; }
SRC="$ROOT/work/xash-nsr"; rm -rf "$SRC"; cp -r "$ROOT/work/xash" "$SRC"
patch -s -d "$SRC" -p1 < "$ROOT/tools/essai-rendu/ref_nsr.patch"
export CC=i686-w64-mingw32-gcc CXX=i686-w64-mingw32-g++ AR=i686-w64-mingw32-ar WINRC="$ROOT/scripts/windres-wrapper.sh"
cd "$SRC"
./waf configure -T release --enable-bundled-deps --enable-stbtt -s "$ROOT/work/sdl-mingw" > /dev/null
./waf build -j"$(nproc)" --targets=ref_gl > /dev/null
i686-w64-mingw32-strip -o "$ROOT/out/ref_nsr.dll" build/ref/gl/ref_gl.dll
ls -l "$ROOT/out/ref_nsr.dll"

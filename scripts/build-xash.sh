#!/usr/bin/env bash
# Compile Xash3D en 32 bits.
# Usage : scripts/build-xash.sh linux|win32
# Prérequis (Ubuntu 24.04) : gcc-multilib g++-multilib mingw-w64 cmake ninja-build
#   libx11-dev:i386 libxext-dev:i386 libxrandr-dev:i386 libxcursor-dev:i386
#   libxi-dev:i386 libxss-dev:i386 libasound2-dev:i386 mesa-common-dev:i386 libgl-dev:i386
set -euo pipefail

TARGET="${1:-}"
case "$TARGET" in linux|win32) ;; *) echo "Usage : $0 linux|win32" >&2; exit 2 ;; esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
source "$ROOT/versions.env"
WORK="$ROOT/work"
SRC="$WORK/xash-$TARGET"
OUT="$ROOT/out/xash-$TARGET"
JOBS="$(nproc)"

# telecharge <url> <sha256> <dossier>
unpack_verified() {
	[ -d "$3" ] && return
	mkdir -p "$WORK/dl"
	local archive="$WORK/dl/$(basename "$1")"
	curl -fsSL --retry 3 -o "$archive" "$1"
	echo "$2  $archive" | sha256sum -c --status || { rm -f "$archive"; echo "Erreur : empreinte incorrecte pour $1" >&2; exit 1; }
	mkdir -p "$3.tmp"
	tar xzf "$archive" -C "$3.tmp" --strip-components 1
	mv "$3.tmp" "$3"
}

[ -d "$WORK/xash" ] || "$ROOT/scripts/fetch.sh" xash
rm -rf "$SRC" "$OUT"
cp -r "$WORK/xash" "$SRC"
for p in "$ROOT"/patches/xash/*.patch; do patch -s -d "$SRC" -p1 < "$p"; done

if [ "$TARGET" = linux ]; then
	export CC="cc -m32" CXX="c++ -m32"
	SDL="$WORK/sdl-linux32"
	if [ ! -d "$SDL" ]; then
		unpack_verified "$SDL_SRC_URL" "$SDL_SRC_SHA256" "$WORK/sdl-src"
		cmake -S "$WORK/sdl-src" -B "$WORK/sdl-src/build" -GNinja -DCMAKE_BUILD_TYPE=Release \
			-DCMAKE_INSTALL_PREFIX="$SDL" -DSDL_STATIC=OFF -DSDL_RENDER=OFF -DSDL_TEST=OFF > /dev/null
		ninja -C "$WORK/sdl-src/build" install -j"$JOBS" > /dev/null
	fi
	EXTRA=(--enable-dedicated --enable-tests)
else
	export CC=i686-w64-mingw32-gcc CXX=i686-w64-mingw32-g++ AR=i686-w64-mingw32-ar
	export WINRC="$ROOT/scripts/windres-wrapper.sh"
	SDL="$WORK/sdl-mingw"
	unpack_verified "$SDL_MINGW_URL" "$SDL_MINGW_SHA256" "$SDL"
	EXTRA=()
fi

cd "$SRC"
./waf configure -T release --enable-bundled-deps --enable-stbtt -s "$SDL" "${EXTRA[@]}"
./waf build -j"$JOBS"
./waf install --destdir="$OUT"

if [ "$TARGET" = linux ]; then
	cp -a "$SDL"/lib/libSDL2-2.0.so.0* "$OUT/"
else
	cp "$SDL/i686-w64-mingw32/bin/SDL2.dll" "$OUT/"
fi

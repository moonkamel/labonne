#!/usr/bin/env bash
# Récupère NS et Xash3D aux versions fixées par versions.env.
# Usage : scripts/fetch.sh [ns|xash|xash-win32|all]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=../versions.env
source "$ROOT/versions.env"
WORK_DIR="${WORK_DIR:-$ROOT/work}"
mkdir -p "$WORK_DIR"

fetch_ns() {
	if [ -d "$WORK_DIR/ns" ]; then
		echo "NS déjà présent : $WORK_DIR/ns"
		return
	fi
	local tmp
	tmp="$(mktemp -d "$WORK_DIR/.ns.XXXXXX")"
	# shellcheck disable=SC2064
	trap "rm -rf '$tmp'" EXIT
	curl -fsSL --retry 3 -o "$tmp/ns.zip" "$NS_ZIP_URL"
	if ! echo "$NS_ZIP_SHA256  $tmp/ns.zip" | sha256sum -c --status; then
		echo "Erreur : empreinte de l'archive NS incorrecte. Relancez le téléchargement." >&2
		exit 1
	fi
	unzip -q "$tmp/ns.zip" 'ns/*' -d "$tmp"
	mv "$tmp/ns" "$WORK_DIR/ns"
}

fetch_xash() {
	local dir="$WORK_DIR/xash"
	git init -q "$dir"
	git -C "$dir" fetch -q --depth 1 https://github.com/FWGS/xash3d-fwgs "$XASH_COMMIT"
	git -C "$dir" checkout -q --detach "$XASH_COMMIT"
	git -C "$dir" submodule update -q --init --recursive --depth 1 --jobs 4
}

# Compilation officielle (MSVC), indispensable sous Windows : le client.dll de NS attend
# un vgui.dll compilé avec MSVC, qu'une compilation MinGW ne peut pas fournir.
fetch_xash_win32() {
	[ -d "$WORK_DIR/xash-official" ] && { echo "Xash3D Windows déjà présent"; return; }
	local tmp
	tmp="$(mktemp -d "$WORK_DIR/.xash.XXXXXX")"
	# shellcheck disable=SC2064
	trap "rm -rf '$tmp'" EXIT
	curl -fsSL --retry 3 -o "$tmp/xash.7z" "$XASH_WIN32_URL"
	if ! echo "$XASH_WIN32_SHA256  $tmp/xash.7z" | sha256sum -c --status; then
		echo "Erreur : empreinte de Xash3D incorrecte. L'adresse officielle suit la dernière version :" >&2
		echo "utilisez l'archive conservée avec le kit, via XASH_WIN32_URL=file:///..." >&2
		exit 1
	fi
	7z x -y -o"$tmp/xash" "$tmp/xash.7z" > /dev/null
	mv "$tmp/xash" "$WORK_DIR/xash-official"
}

case "${1:-all}" in
	ns) fetch_ns ;;
	xash) fetch_xash ;;
	xash-win32) fetch_xash_win32 ;;
	all) fetch_ns; fetch_xash; fetch_xash_win32 ;;
	*) echo "Usage : $0 [ns|xash|xash-win32|all]" >&2; exit 2 ;;
esac

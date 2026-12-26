#!/usr/bin/env bash
# Récupère NS et Xash3D aux versions fixées par versions.env.
# Usage : scripts/fetch.sh [ns|xash|all]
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

case "${1:-all}" in
	ns) fetch_ns ;;
	xash) fetch_xash ;;
	all) fetch_ns; fetch_xash ;;
	*) echo "Usage : $0 [ns|xash|all]" >&2; exit 2 ;;
esac

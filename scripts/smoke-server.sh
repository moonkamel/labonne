#!/usr/bin/env bash
# Partie de bots sur un serveur Xash3D sans écran. Usage : HL_VALVE_DIR=/chemin/valve smoke-server.sh [--minutes N] [--map NOM]
set -euo pipefail
cd "$(dirname "$0")/.."
minutes=1 map=ns_eclipse
while [ $# -gt 0 ]; do case $1 in --minutes) minutes=$2; shift 2;; --map) map=$2; shift 2;; *) echo "Option inconnue : $1" >&2; exit 2;; esac; done
[ -f "${HL_VALVE_DIR:-}/liblist.gam" ] || { echo "HL_VALVE_DIR doit indiquer le dossier valve de Half-Life. Aucun essai n'a été fait." >&2; exit 2; }
root=$PWD; run=$(mktemp -d); trap 'rm -rf "$run"' EXIT
cp -r "$root/out/xash-linux/." "$run/"; cp -rs "$(realpath "$HL_VALVE_DIR")/." "$run/valve/" 2>/dev/null || true
cp -rs "$root/work/ns" "$run/ns"
mkdir -p out/smoke; log="$root/out/smoke/$map-${minutes}min.log"; wanted=$((minutes * 60))
cd "$run"; start=$SECONDS; code=0
{ sleep 3; printf 'mp_botautomode 1\nmp_botusemapdefaults 0\nmp_botminplayers 12\nmp_botsenabled 1\n'
  for ((t = 0; t < minutes; t++)); do sleep 60; echo status; done; sleep 2; echo quit; } |
  LD_LIBRARY_PATH=. ./xash3d -dedicated -game ns -port "${PORT:-27110}" +sv_lan 1 +maxplayers 16 +map "$map" > "$log" 2>&1 || code=$?
echo "NSR-SMOKE: exit=$code seconds=$((SECONDS - start)) wanted=$wanted" >> "$log"
cd "$root"; echo "Journal : $log"; python3 scripts/smoke_verdict.py "$log"

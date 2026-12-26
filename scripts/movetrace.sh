#!/usr/bin/env bash
# Relève les mouvements : movetrace.sh hlds|xash <sortie.csv>. HLDS_DIR : serveur dédié officiel (Linux).
set -euo pipefail
cd "$(dirname "$0")/.."; root=$PWD; out=$(realpath -m "$2"); so=$root/out/movetrace/nsr_trace.so
[ -x "${HLDS_DIR:-}/hlds_linux" ] || { echo "HLDS_DIR doit indiquer le serveur dédié officiel." >&2; exit 2; }
run=$(mktemp -d); trap 'rm -rf "$run"' EXIT
cp -rs "$(realpath "$HLDS_DIR")/valve" "$run/valve"; cp -rs "$root/work/ns" "$run/ns"
rm "$run/ns/dlls/ns.so"; cp "$so" "$run/ns/dlls/ns.so"
# réglage volontairement différent, pour vérifier que l'outil voit l'écart
if [ -n "${NSR_CVAR:-}" ]; then cp --remove-destination "$(readlink -f "$run/ns/server.cfg")" "$run/ns/server.cfg"; printf '\n%s\n' "$NSR_CVAR" >> "$run/ns/server.cfg"; fi
case $1 in
  hlds) find "$(realpath "$HLDS_DIR")" -maxdepth 1 -type f -exec cp {} "$run/" \;; cmd=(./hlds_linux -insecure -nomaster);;
  xash) cp -r out/xash-linux/. "$run/"; cmd=(./xash3d -dedicated);;
  *) exit 2;;
esac
cd "$run"; sleep 55 | LD_LIBRARY_PATH=. timeout 52 "${cmd[@]}" -game ns -port "${PORT:-27150}" +sv_lan 1 +maxplayers 16 +sys_ticrate 100 +map ns_eclipse > "$out.log" 2>&1 || true
grep -a NSR-MOVE "$out.log" || true
cp movetrace.csv "$out"

#!/usr/bin/env bash
# Assemble le kit Windows : out/kit/NSRemastered-kit.zip. $1 (facultatif) : dossier materials à ajouter.
set -euo pipefail
cd "$(dirname "$0")/.."
. ./versions.env
[ -f work/xash-official/xash3d.exe ] || { echo "Lancez d'abord scripts/fetch.sh xash-win32" >&2; exit 1; }
stage=$(mktemp -d); trap 'rm -rf "$stage"' EXIT
k="$stage/NSRemastered-kit"; mkdir -p "$k" out/kit
cp kit/* docs/etape-1-test-joueur.md "$k/"
cp -r work/xash-official "$k/xash3d"
find "$k/xash3d" -name '*.pdb' -delete
cp licences/GPL-3.txt "$k/xash3d/LICENCE-GPL-3.txt"
cp work/xash/README.md "$k/xash3d/README-Xash3D.md"
echo "Code source de Xash3D FWGS : https://github.com/FWGS/xash3d-fwgs/tree/$XASH_COMMIT" > "$k/xash3d/SOURCE-Xash3D.txt"
if [ $# -gt 0 ]; then cp -r "$1" "$k/materials"; fi
rm -f out/kit/NSRemastered-kit.zip
(cd "$stage" && python3 -m zipfile -c kit.zip NSRemastered-kit)
mv "$stage/kit.zip" out/kit/NSRemastered-kit.zip
ls -l out/kit/NSRemastered-kit.zip

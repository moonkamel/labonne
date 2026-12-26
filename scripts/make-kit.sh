#!/usr/bin/env bash
# Assemble le kit Windows : out/kit/NSRemastered-kit.zip. Les textures sont livrées à part (tools/textures/package.py).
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
echo "Code source de Xash3D FWGS : https://github.com/FWGS/xash3d-fwgs/tree/$XASH_COMMIT
Seule modification : xash3d.exe est autorisé à utiliser 4 Go de mémoire au lieu de 2 (drapeau LARGE_ADDRESS_AWARE), pour les textures en haute définition." > "$k/xash3d/SOURCE-Xash3D.txt"
if [ -f out/ref_nsr.dll ]; then
	cp out/ref_nsr.dll tools/essai-rendu/ref_nsr.patch "$k/xash3d/"
	echo "ref_nsr.dll : rendu ajouté par NS Remastered, sous GPL-3. Sa source est le dossier ref/gl du code ci-dessus, modifié par ref_nsr.patch." >> "$k/xash3d/SOURCE-Xash3D.txt"
fi
python3 - "$k/xash3d/xash3d.exe" <<'PY'
import struct, sys
d = bytearray(open(sys.argv[1], "rb").read()); pe = struct.unpack_from("<I", d, 60)[0]
assert d[pe:pe + 4] == b"PE\0\0"
d[pe + 22] |= 0x20
open(sys.argv[1], "wb").write(d)
PY
rm -f out/kit/NSRemastered-kit.zip
(cd "$stage" && python3 -m zipfile -c kit.zip NSRemastered-kit)
mv "$stage/kit.zip" out/kit/NSRemastered-kit.zip
ls -l out/kit/NSRemastered-kit.zip

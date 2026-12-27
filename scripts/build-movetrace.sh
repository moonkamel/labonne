#!/usr/bin/env bash
# Compile l'enveloppe de mesure des mouvements : out/movetrace/nsr_trace.so
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p out/movetrace; ns=$(realpath work/ns/dlls/ns.so); x=work/xash
g++ -m32 -shared -fPIC -O1 -w -fvisibility=hidden -DNS_SO="\"$ns\"" -DMARINE_POS="${MARINE_POS:--1375,1984,884}" -DSKULK_POS="${SKULK_POS:-465,-3097,387}" \
  -I$x/common -I$x/engine -I$x/public -I$x/3rdparty/library_suffix/include tools/movetrace/movetrace.cpp -o out/movetrace/nsr_trace.so \
  -Wl,--no-as-needed "$ns" -Wl,-rpath,"$(dirname "$ns")" -ldl

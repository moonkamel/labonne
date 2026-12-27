#!/bin/bash
# lot.sh <durée> <scène…> : tourne les scènes, trois à la fois
cd /tmp/claude-0/s/890200121774/scratchpad/film2; D=$1; shift; f() { k=$1; shift; for n in "$@"; do m=$(cat scenes/$n.carte); a=$(grep -c '^A [^ ]* 1 ' scenes/$n.txt); b=$(grep -c '^A [^ ]* 2 ' scenes/$n.txt); q=$((a>b?a:b)); q=$((2*q+2)); [ $q -lt 10 ] && q=10; [ $q -gt 22 ] && q=22
for e in ${ESSAIS:-1 2 3}; do timeout 118 xvfb-run -a -s "-screen 0 640x480x24" bash tourne.sh $n 2${k}$((RANDOM%80+10)) $m $D $q > mes/$n-res.txt 2>&1; z=$(($(grep -c 'ACTEUR' mes/$n-res.txt)-$(grep -c '^A ' scenes/$n.txt)-$(grep 'PAS PRET' mes/$n-res.txt | grep -vc 'kit jet'))); echo "$n essai $e $(date +%T) manque $z"; [ $z = 0 ] && break; done; done; }
a=("$@"); for k in 1 2 3; do L=(); for ((i=k-1;i<${#a[@]};i+=3)); do L+=(${a[i]}); done; [ ${#L[@]} -gt 0 ] && f 5$k "${L[@]}" & done; wait

#!/bin/bash
# armes.sh <dossier de travail> : refait les neuf armes du marine et leur version armure lourde, 4 à la fois, et mesure la part d'écran cachée
# NSR_JEU : dossier ns installé ; les .nsm vont dans <dossier de travail>/models
cd "$(dirname "$0")"; export D=$1; mkdir -p "$D/models"
printf '%s\n' {mg,kn,hg,sg,hmg,gg,gr,mine,welder}{,_hv} | xargs -P4 -I{} bash -c 'w={}; b=${w%_hv}; [ $b = mg ] && b=lmg
m=$NSR_JEU/models/v_$w.mdl; python3 -W ignore $b.py $m "$D/$w.npz" && python3 -W ignore ecrire.py $m "$D/$w.npz" "$D/models" && python3 -W ignore cache.py $m "$D/$w.npz" | sed "s/^/v_$w /"'

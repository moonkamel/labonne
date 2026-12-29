#!/bin/bash
# corps.sh <dossier> : mains des neuf armes (normales et armure lourde), marine, commandant et armure lourde. NSR_JEU : dossier ns installé
set -e; cd "$(dirname "$0")"; D=$(mkdir -p "$1" && realpath "$1"); J=$NSR_JEU/models; mkdir -p "$D"/nsm "$D"/player/{soldier,commander,heavy}
python3 mains.py ref "$D"
printf '%s\n' {kn,mg,hg,sg,hmg,gg,gr,mine,welder}{,_hv} | xargs -P4 -I{} sh -c 'python3 mains.py {} "$0" && python3 ecrire_souple.py "$1"/v_{}.mdl "$0"/nsm "$0"/m_{}.pkl && python3 silhouette.py "$1"/v_{}.mdl "$0"/m_{}.npz' "$D" "$J"
for q in soldier:0,1 heavy:0; do IFS=: read n p <<< $q; RETRAIT=.2 BOMBE=.5 python3 corps.py $J/player/$n/$n.mdl "$D"/$n.npz $p 4 45000 14000 5000; python3 silhouette.py $J/player/$n/$n.mdl "$D"/$n.npz; done
for q in soldier:soldier commander:soldier heavy:heavy; do IFS=: read n s <<< $q; python3 ecrire_souple.py $J/player/$n/$n.mdl "$D"/player/$n "$D"/$s.npz "$D"/${s}_1.npz "$D"/${s}_2.npz; done

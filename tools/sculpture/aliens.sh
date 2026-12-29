#!/bin/bash
# aliens.sh <dossier> : gorge, lerk, fade, onos, puis les vues à la première personne des cinq aliens et leurs projectiles. NSR_JEU : dossier ns installé
set -e; cd "$(dirname "$0")"; D=$(mkdir -p "$1" && realpath "$1"); J=$NSR_JEU/models; export OMP_NUM_THREADS=1 D J; mkdir -p "$D"/vues
corps(){ mkdir -p "$D/alien$1"; f=$J/player/alien$1/alien$1.mdl; o=$D/a$1; RETRAIT=$2 MINCE=$3 BOMBE=.5 python3 corps.py $f "$o".npz 0 4 45000 14000 5000; python3 silhouette.py $f "$o".npz; python3 ecrire_souple.py $f "$D/alien$1" "$o".npz "$o"_1.npz "$o"_2.npz; }
vue(){ f=$J/v_lvl$1.mdl; TAILLE=$2 BOMBE=$4 RETRAIT=.3 MINCE=.12 python3 corps.py $f "$D/v$1".npz tout 4 $3; python3 silhouette.py $f "$D/v$1".npz; python3 ecrire_souple.py $f "$D/vues" "$D/v$1".npz; }
projectile(){ f=$J/$1.mdl; TAILLE=$4 BOMBE=.5 RETRAIT=.3 MINCE=.12 python3 corps.py $f "$D/$1".npz tout $3 $2; python3 silhouette.py $f "$D/$1".npz; python3 ecrire_souple.py $f "$D/vues" "$D/$1".npz; }
export -f corps vue projectile
printf '%s\n' 'corps 2 .2 .25' 'corps 3 .4 .22' 'corps 4 .3 .25' 'corps 5 .4 .4' 'vue 1 80 14000 .5' 'vue 2 60 16000 .25' 'vue 3 70 16000 .5' 'vue 4 80 20000 .5' 'vue 5 80 16000 .5' 'projectile spike 2000 4 40' 'projectile parasite 3000 5 40' 'projectile acidrocket 4000 5 26' 'projectile bilebomb 6000 4 30' | xargs -P4 -I{} bash -ec '{}'

#!/bin/bash
# aliens.sh <images x4> <pack> [aperçus] : fabrique la couleur et le relief de tous les aliens (5 min, 4 à la fois) et la liste du pack
set -e; I=$1 P=$2 V=${3:-/dev/null}; D=$(cd "$(dirname "$0")"; pwd); mkdir -p "$P/images"
M=ns/materials/models; : > "$P/liste.txt"
while read -r img nom pas brille chemins; do
  c= r=; for x in $chemins; do c="$c|$M/$x"; r="$r|$M/${x}_nsr"; done
  echo "$nom.jpg$c" >> "$P/liste.txt"; echo "${nom}_nsr.png$r" >> "$P/liste.txt"
  echo "$img $nom $pas $brille"
done <<'L' | xargs -P4 -L1 bash -c 'OMP_NUM_THREADS=1 python3 '"$D"'/relief.py '"$I"'/$0.jpg '"$P"'/images/$1.jpg '"$P"'/images/$1_nsr.png $2 $3 '"$V"'/$1.jpg | sed "s/^/$1 /"'
bdb370f31381fce4 skulk 1 1 player/alien1/alien1/alien_level1
06bfb7c157e97733 gorge 1 .6 player/alien2/alien2/alien_level2
eb7cb8b877afce7d lerk .9 .75 player/alien3/alien3/alien_level3
2b0450023b8d462c fade .8 1 player/alien4/alien4/alien_level4
4a11c6f909a7f94e onos .6 1 player/alien5/alien5/alien_level5
87e18ed724938325 oeuf 1 .75 player/gestate/gestate/alien_gestation player/gestate/gestatet/alien_gestation
4b36b608855dee99 ruche .7 .45 hive/alien_hive
d755516acb75596b ressource1 1.2 .7 ba_chamber/bld_alienresrc1 ba_resource/bld_alienresrc1
12dadee496cc359d ressource2 1.2 .45 ba_chamber/bld_alienresrc2 ba_resource/bld_alienresrc2
3fd16541e0d65690 defense1 1.2 1 ba_defense/bld_aliendef1
22615f6a3c7b20bb defense2 1.2 1 ba_defense/bld_aliendef2
360e2925337c7bae mouvement1 1.2 1 ba_movement/bld_alienmov1
32ca97f2c79cc30a mouvement2 1.2 1 ba_movement/bld_alienmov2
2f3518650b6e78a2 offense1 1.2 1 ba_offense/bld_alienoff1
47f0908652f61816 offense2 1.2 1 ba_offense/bld_alienoff2
9f0cfbdfdfa374a5 sensorielle1 1.2 1 ba_sensory/bld_aliensens1
27b426df4382a782 sensorielle2 1.2 1 ba_sensory/bld_aliensens2
166f75ceab91ec42 vue-skulk1 1 1 v_lvl1/view_lev1bite1
77b9d6abb7961c38 vue-skulk2 1 1 v_lvl1/view_lev1bite2
cdc891ced758024f vue-skulk3 1 1 v_lvl1/view_leap2
4659ad3d2bb31da0 vue-gorge 1 1 v_lvl2/v_lev2spit
f5eb69f7f02b847a vue-lerk1 1 1 v_lvl3/view_lev3_01
7c4133d030cb8425 vue-lerk2 1 1 v_lvl3/view_lev3_02
4c594d51db9633cb vue-fade1 1 1 v_lvl4/view_lev4cannon
9cd711bb31e0d7ea vue-fade2 1 1 v_lvl4/view_L4claws
44d6cae080ac9eef vue-onos1 1 1 v_lvl5/view_level501
37d4d2e232ee7379 vue-onos2 1 1 v_lvl5/view_level502
L

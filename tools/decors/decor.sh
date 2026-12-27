#!/bin/bash
# decor.sh <préfixe> <port> <carte> "x y z yaw pitch;…" : une photo (nouveau et ancien rendu) à chaque endroit d'une carte
cd "$(dirname "$0")"; export LD_LIBRARY_PATH=. LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy NSR_SANSARME=1 NSR_SANSROBOT=1; P=$1; rm -f mes/$P-*.raw
export HOME=$PWD/h$2 NSR_VUE=$PWD/mes/$P-vue.txt; mkdir -p $HOME; : > $NSR_VUE
(sleep 72; echo quit) | timeout 75 ./xash3d -dedicated -game ns -ip 127.0.0.1 -port $2 +sv_lan 1 +mp_limitteams 0 +maxplayers 8 +map $3 > mes/$P-srv.txt 2>&1 & D=$!
NSR_MESURE=$PWD/mes/$P timeout -k 2 75 ./xash3d -game ns -console -windowed -width 1280 -height 720 -ref nsr -bugcomp always_textinput +gl_msaa 0 +host_allow_materials 1 +fs_mount_addon 1 +r_ripple 0 $PLUS > mes/$P.txt 2>&1 & C=$!
t() { xdotool type --delay 8 "$1"; xdotool key Return; sleep .2; }
sleep 5; xdotool mousemove 175 440 click 1; sleep 1; t ''; t 'bind F5 jointeamone'; t 'bind F9 "r_nsr_debug 9"'; t 'bind F8 "r_nsr_debug 0"'; t 'bind F7 "r_nsr_depth -1"'; t 'bind F6 "r_nsr_depth 1"'; t "connect 127.0.0.1:$2"
sleep 11; xdotool key F5; sleep 3
photo() { n=$(ls mes/$P-*.raw 2>/dev/null | wc -l); xdotool key F9; for k in $(seq 20); do sleep .2; [ $(ls mes/$P-*.raw 2>/dev/null | wc -l) -gt $n ] && break; done; xdotool key F8; sleep .3; }
# deux photos par endroit : relief déduit (ancien), puis relief préparé (nouveau)
IFS=';' read -ra L <<< "$4"; for v in "${L[@]}"; do echo "$v" > $NSR_VUE; xdotool key F7; sleep 2; photo; xdotool key F6; sleep .5; photo; ls mes/$P-*.raw | wc -l; done
pkill -P $C; pkill -P $D; wait 2>/dev/null

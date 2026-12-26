#!/bin/bash
# objets.sh <préfixe> <port> <mat> <carte> "x y z yaw pitch" "modèle seq dist haut;…" : un modèle à la fois, image du moteur
cd "$(dirname "$0")"; export LD_LIBRARY_PATH=. LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy; P=$1
export HOME=$PWD/h$2 NSR_VUE=$PWD/mes/$P-vue.txt NSR_OBJET=$PWD/mes/$P-obj.txt; mkdir -p $HOME; : > $NSR_OBJET
(sleep 80; echo quit) | timeout 84 ./xash3d -dedicated -game ns -ip 127.0.0.1 -port $2 +sv_lan 1 +mp_limitteams 0 +maxplayers 8 +map $4 > mes/$P-srv.txt 2>&1 & D=$!
NSR_MESURE=$PWD/mes/$P timeout -k 2 84 ./xash3d -game ns -console -windowed -width 1280 -height 720 -ref nsr -bugcomp always_textinput +gl_msaa 0 +host_allow_materials $3 +fs_mount_addon $3 +r_ripple 0 > mes/$P.txt 2>&1 & C=$!
t() { xdotool type --delay 8 "$1"; xdotool key Return; sleep .2; }
sleep 5; xdotool mousemove 175 440 click 1; sleep 1; t ''; t 'bind F5 jointeamone'; t 'bind F9 "r_nsr_debug 9"'; t 'bind F8 "r_nsr_debug 0"'; t 'r_drawviewmodel 0'; t "connect 127.0.0.1:$2"
sleep 13; xdotool key F5; sleep 4; echo "$5" > $NSR_VUE; sleep 3; : > mes/$P-liste.txt
IFS=';' read -ra L <<< "$6"; for l in "${L[@]}"; do echo "$l" > $NSR_OBJET; sleep 2.2; xdotool key F9; sleep 1.6; xdotool key F8; sleep .5; echo "$(ls mes/$P-*.raw | sed 's/.*-\([0-9]*\).raw/\1/' | sort -n | tail -1) $l" >> mes/$P-liste.txt; done
cat mes/$P-liste.txt; pkill -P $C; pkill -P $D; wait 2>/dev/null

#!/bin/bash
# tourne.sh <nom> <port> <carte> <durée s> [robots] : joue scenes/<nom>.txt et l'enregistre dans <nom>.dem
S=/tmp/claude-0/s/890200121774/scratchpad; F=$S/film2; cd $S/jeu; export LD_LIBRARY_PATH=. LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy HOME=$PWD/hr$2 NSR_FILM=1 NSR_SCENE=$F/scenes/$1.txt NSR_JOURNAL=$F/mes/$1-journal.txt; mkdir -p $HOME; rm -f $NSR_JOURNAL ns/$1.dem
(sleep 1; echo 'sv_cheats 1'; echo 'mp_botautomode 1'; echo 'mp_botusemapdefaults 0'; echo "mp_botminplayers ${5:-12}"; echo 'mp_botsenabled 1'; sleep 115; echo quit) | timeout -k 2 118 ./xash3d -dedicated -game ns -ip 127.0.0.1 -port $2 +sv_lan 1 +sv_cheats 1 +sv_novis 1 +sv_maxupdaterate 100 +sys_ticrate 100 +mp_limitteams 0 +maxplayers 24 +map $3 > $F/mes/$1-srv.txt 2>&1 & D=$!
LD_PRELOAD=$S/film/marge.so ./xash3d -game ns -console -windowed -width 640 -height 480 -ref gl -bugcomp always_textinput +host_allow_materials 0 +cl_updaterate 100 +cl_cmdrate 60 +rate 100000 +fps_max 60 > $F/mes/$1-cli.txt 2>&1 & C=$!
t() { xdotool type --delay 8 "$1"; xdotool key Return; sleep .2; }
sleep 4; xdotool mousemove 115 293 click 1; sleep 1; t ''; t 'bind F5 spectate'; t "bind F6 \"record $1\""; t 'bind F7 stop'; t "connect 127.0.0.1:$2"
sleep 10; xdotool key F5
for i in $(seq 300); do [ -s $NSR_JOURNAL ] && break; sleep .2; done; sleep .4; xdotool key F6; sleep $(($4/2)); import -window root $F/mes/$1.png; sleep $(($4-$4/2+2)); xdotool key F7; sleep 1
kill $C; pkill -P $D; kill $D 2>/dev/null; pkill -P $$ sleep; sleep .5; ls -la ns/$1.dem; grep -a ACTEUR $F/mes/$1-srv.txt

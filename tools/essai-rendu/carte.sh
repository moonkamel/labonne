#!/bin/bash
# carte1.sh <carte> : charge la carte dès le lancement, vérifie son nom dans le journal, mémoire et image
cd "$(dirname "$0")"; export LD_LIBRARY_PATH=. LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy HOME=$PWD/hk$1; mkdir -p $HOME
./xash3d -game ns -console -windowed -width 1280 -height 720 -ref nsr -bugcomp always_textinput -dev 1 +host_allow_materials 1 +fs_mount_addon 1 +r_ripple 0 +exec nsr-rendu.cfg +map $1 > cartes2/un-$1.txt 2>&1 & C=$!
sleep 27; import -window root cartes2/$1.png; kill -0 $C && echo "$1 $(grep -c "Spawn Server: $1" cartes2/un-$1.txt) $(awk '/VmHWM/{printf "%d Mo",$2/1024}' /proc/$C/status)"; kill -9 $C

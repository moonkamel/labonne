#!/bin/bash
# duree.sh <préfixe> <compression 0/1> <carte> : temps processeur et temps réel du chargement, jusqu'à ce que la mémoire se stabilise
cd "$(dirname "$0")"; export LD_LIBRARY_PATH=. LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy HOME=$PWD/hc$1; mkdir -p $HOME
./xash3d -game ns -console -windowed -width 640 -height 480 -ref nsr -bugcomp always_textinput -dev 2 +r_nsr_compress $2 +host_allow_materials 1 +fs_mount_addon 1 +exec nsr-rendu.cfg +map $3 2>&1 | while IFS= read -r l; do printf '%s %s\n' "$(date +%s.%N | cut -c7-14)" "$l"; done > mes/$1.txt & 
for i in $(seq 32); do sleep 1; p=$(pgrep -n -f "r_nsr_compress $2 .*map $3"); awk -v i=$i "{printf \"%s:%.1f \",i,(\$14+\$15)/100}" /proc/$p/stat; done; echo; grep VmHWM /proc/$p/status; kill -9 $p

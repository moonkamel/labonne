#!/bin/bash
# rejoue.sh <démo> <mode: avant|apres> <caméras> <sortie> <ips> <L> <H> <secondes max>
S=/tmp/claude-0/s/890200121774/scratchpad; cd $S/jeu; export LP_NUM_THREADS=${LPT:-0}; [ $LP_NUM_THREADS = 0 ] && unset LP_NUM_THREADS; export LD_LIBRARY_PATH=/tmp/claude-0/s/890200121774/scratchpad/demos/lib:. LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy HOME=$PWD/hf$2$BASHPID; mkdir -p $HOME
export NSR_PIVOT=$S/film4/$4-pivot.txt NSR_IPS=$5 NSR_CAMERA=$3 NSR_FILM_TEMPS=$S/film4/$4.txt NSR_SONS=$S/film4/$4-sons.txt
export NSR_FILM_SORTIE="ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgb24 -s $6x$7 -r $5 -i - -vf vflip -c:v libx264 -preset veryfast -crf 17 -pix_fmt yuv420p -threads 1 $S/film4/$4.mp4"
if [ $2 = avant ]; then O="-ref gl +host_allow_materials 0 +fs_mount_addon 0"; else O="-ref nsr +host_allow_materials 1 +fs_mount_addon 1"; fi
timeout -k 3 $8 ./xash3d -game ns -console -windowed -width $6 -height $7 $O -bugcomp always_textinput +gl_msaa 0 +r_ripple 0 +cl_fixtimerate 0 +spec_autodirector 0 > $S/film4/$4-log.txt 2>&1 & C=$!
t() { xdotool type --delay 8 "$1"; xdotool key Return; sleep .2; }
sleep 4; for z in 1 2 3 4 5 6; do xdotool mousemove $((175*$7/720)) $((440*$7/720)) click 1; sleep 1; t ''; t "playdemo $1"; sleep 1.5; grep -aq '>playdemo' $S/film4/$4-log.txt && break; sleep 1; done; grep -aq '>playdemo' $S/film4/$4-log.txt || pkill -P $C
while kill -0 $C 2>/dev/null; do sleep 1; grep -q 'Demo.*complet\|playback.*stop\|timedemo\|FIN' $S/film4/$4-log.txt && break; done; sleep 1; pkill -P $C; wait 2>/dev/null

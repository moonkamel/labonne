S=/tmp/claude-0/s/890200121774/scratchpad; cd $S/jeu; export LD_LIBRARY_PATH=${LIB:-.}:. LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy HOME=$PWD/hf_ensl; mkdir -p $HOME
${PRE:-} timeout -k 3 ${2:-40} ${XB:-./xash3d} -game ns -console -dev 2 -windowed -width 640 -height 480 -ref gl +host_allow_materials 0 +cl_fixtimerate 0 -bugcomp always_textinput > $S/demos/log.txt 2>&1 & C=$!
t() { xdotool type --delay 8 "$1"; xdotool key Return; sleep .3; }
sleep 4; for z in 1 2 3 4; do xdotool mousemove 116 293 click 1; sleep 1; t ''; t "playdemo $1"; sleep 1; grep -aq 'playdemo' $S/demos/log.txt && break; done
i=0; while kill -0 $C 2>/dev/null; do sleep 3; import -window root $S/demos/s$i.png 2>/dev/null; i=$((i+1)); done; wait 2>/dev/null

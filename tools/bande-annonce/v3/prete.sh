# prete.sh on|off : met le dossier de jeu en mode tournage, ou le remet comme avant
S=/tmp/claude-0/s/890200121774/scratchpad; cd $S/jeu
if [ $1 = on ]; then cp $S/film/linux/build/engine/libxash.so .
 for d in maps:bsp navmeshes:nav materials/maps:bsp; do p=ns/${d%%:*}; e=${d##*:}; for f in $p/ns_*.$e; do [ -e $f ] || continue; b=$(basename $f .$e); ln -sfn $(basename $f) $p/co_x${b#ns_}.$e; done; done
 for f in $S/film2/demos/*.dem; do ln -sfn $f ns/; done
else cp $S/film/avant/libxash.so .; find ns/maps ns/navmeshes ns/materials/maps -maxdepth 1 -type l -name 'co_x*' -delete; find ns -maxdepth 1 -type l -name '*.dem' -delete; rm -rf hfavant[0-9]* hfapres[0-9]*; fi

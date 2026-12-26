cd "$(dirname "$0")"; m=$1; shift
for r in "$@"; do d=${r/v5/c5}; timeout 900 xvfb-run -a -s "-screen 0 1920x1080x24" bash rejoue.sh $d $m $PWD/cam/F$r.txt out/$r-$m 30 1920 1080 890 >/dev/null 2>&1; echo "$r $m $(wc -l < out/$r-$m.txt) $(date +%T)"; done

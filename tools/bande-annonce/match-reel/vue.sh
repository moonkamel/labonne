# vue.sh <nom> <joueur|fichier> <t0> <t1> [mode] [ips] [L] [H] [max]
S=/tmp/claude-0/s/890200121774/scratchpad; cd $S/demos; L=${7:-640}; H=${8:-360}
printf "1 $3 0 0 0 0 0 0\n1 $4 0 0 0 0 0 0\n" > out/$1-cam.txt
NSR_SUIVI=$2 timeout ${9:-70} xvfb-run -a -s "-screen 0 ${L}x${H}x24" bash rejoue.sh ${DEMO:-essai_ensl} ${5:-apres} $S/demos/out/$1-cam.txt ../demos/out/$1 ${6:-15} $L $H ${9:-68} >/dev/null 2>&1
ffmpeg -loglevel error -y -i out/$1.mp4 -vf "select='not(mod(n,${PAS:-10}))',scale=480:-1,tile=4x4" -frames:v 1 out/$1.jpg; wc -l out/$1.txt

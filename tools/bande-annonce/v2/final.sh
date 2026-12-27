# final.sh <langue> : montage pleine définition en 4 morceaux (coupés sur des noirs ou des coupes), son, assemblage
cd /tmp/claude-0/s/890200121774/scratchpad/film2; L=$1; C=(0 26 52 74 98)
for i in 0 1 2 3; do (python3 monte.py 1920 816 3 $L out/F$L$i.mp4 ${C[$i]} ${C[$((i+1))]} 2>&1 | grep -E "manque|fini" > out/F$L$i.log) & done; wait; cat out/F$L?.log
[ -f son/final.wav ] || python3 bande_son.py 1920 3 son/final.wav | tail -7
for i in 0 1 2 3; do echo "file 'F$L$i.mp4'"; done > out/F$L.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i out/F$L.txt -i son/final.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart -t 98 out/NS-bande-annonce-$L.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,bit_rate -of compact out/NS-bande-annonce-$L.mp4; ls -la out/NS-bande-annonce-$L.mp4

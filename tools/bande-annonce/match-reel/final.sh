# final.sh : montage Full HD en morceaux coupés sur des changements de plan (4 à la fois), son, assemblage
cd /tmp/claude-0/s/890200121774/scratchpad/film3
python3 -c "
import montage_plan as M
D=M.DUREE; c=[0]+[min((p.a for p in M.PLANS),key=lambda a:abs(a-D*k/12)) for k in range(1,12)]+[D]; print('\n'.join('%.3f %.3f'%x for x in zip(c[:-1],c[1:])))" > out/coupes.txt
i=0; while read a b; do echo "$(printf %02d $i) $a $b"; i=$((i+1)); done < out/coupes.txt | xargs -P 4 -L 1 sh -c '[ -f out/F$0.ok ] || { python3 monte.py 1920 1080 1 en out/F$0.mp4 $1 $2 > out/F$0.log 2>&1 && grep -q fini out/F$0.log && touch out/F$0.ok; }'
python3 bande_son.py 1920 1 son/final.wav > out/son.log
ls out/F??.mp4 | sed "s/.*/file '&'/;s/out\///" > out/F.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i out/F.txt -i son/final.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart out/NS-co_faceoff.mp4
cat out/F??.log out/son.log; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,bit_rate -of compact out/NS-co_faceoff.mp4; ls -la out/NS-co_faceoff.mp4; echo TERMINE

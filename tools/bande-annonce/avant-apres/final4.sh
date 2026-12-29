# final4.sh : montage en 12 morceaux (4 à la fois), son, assemblage
cd "$(dirname "$0")"; rm -f out/F??.mp4
python3 -c "
import monte4 as M
b=[0]+[p[1] for p in M.PLANS][1::2]+[M.NB]
for i,(x,y) in enumerate(zip(b,b[1:])): print('%02d'%i,x,y)" > out/coupes.txt
xargs -P 4 -L 1 sh -c 'python3 monte4.py 1920 out/F$0.mp4 $1 $2' < out/coupes.txt
python3 son4.py son/final.wav; ls out/F??.mp4 | sed "s/out\///;s/.*/file '&'/" > out/F.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i out/F.txt -i son/final.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart out/NS-Avant-Apres-1080p60.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -of compact out/NS-Avant-Apres-1080p60.mp4; ls -la out/NS-*.mp4; echo TERMINE

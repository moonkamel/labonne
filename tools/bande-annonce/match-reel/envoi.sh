cd /tmp/claude-0/s/890200121774/scratchpad/film3
until grep -q TERMINE out/final.log; do sleep 3; done
# fichier d'envoi : < 400 Mo
ffmpeg -loglevel error -y -i out/NS-co_faceoff.mp4 -c:v libx264 -preset medium -b:v 9200k -maxrate 16000k -bufsize 24000k -profile:v high -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a copy -movflags +faststart out/NS-Real-Match-co_faceoff-1080p60.mp4
ls -la out/NS-*.mp4; echo ENVOI_PRET

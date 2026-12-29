"""apercu.py <démo> <carte> [mode] : planche des balades proposées, 5 images par trajet"""
import sys, json, math, subprocess, os, numpy as np
from PIL import Image, ImageDraw
from parcours import caps
d, m = sys.argv[1:3]; mode = sys.argv[3] if len(sys.argv) > 3 else 'apres'; T0 = {'c': 48, 'n': 23.4, 'r': 38}[d[0]]; J = json.load(open(f'cam/P{m}.json')); L = []; k = 0
for j in J:
    T = np.array(j['T']); y, p = caps(T)
    for f in (.02, .25, .5, .75, .97):
        i = int(f * (len(T) - 1)); k += 1; t = T0 + k * .25; x = '%.1f %.1f %.1f %.2f %.2f 95' % (*T[i], math.degrees(p[i]), math.degrees(y[i])); L += [f'{k} {t:.3f} {x}', f'{k} {t+.05:.3f} {x}']
n = f'A{m}-{mode}'; open(f'cam/{n}.txt', 'w').write('\n'.join(L) + '\n')
subprocess.run(['timeout', '95', 'xvfb-run', '-a', '-s', '-screen 0 640x360x24', 'bash', 'rejoue.sh', d, mode, os.path.abspath(f'cam/{n}.txt'), f'vig/{n}', '30', '640', '360', '90'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
N = [int(l.split()[0]) for l in open(f'vig/{n}.txt')]; W, H = 384, 216
b = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'vig/{n}.mp4', '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout; A = np.frombuffer(b, np.uint8).reshape(-1, H, W, 3)
C = Image.new('RGB', (W * 5, H * len(J))); D = ImageDraw.Draw(C)
for i, q in enumerate(N[:len(A)]): C.paste(Image.fromarray(A[i]), ((q - 1) % 5 * W, (q - 1) // 5 * H))
for i in range(len(J)): D.text((6, i * H + 4), f'{m} {i}', fill='yellow', font_size=26)
C.save(f'vig/{n}.jpg', quality=85); print(n, len(set(N)), '/', k)

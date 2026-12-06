"""Optical-flow in-betweening of a looping sprite sheet: n frames -> n*k frames (RGBA)."""
import sys, numpy as np, cv2
src, dst, fw, n, k, cols = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6])
sheet = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
h = sheet.shape[0]
fr = [sheet[:, i * fw:(i + 1) * fw] for i in range(n)]
pm = [np.dstack([f[..., :3] * f[..., 3:], f[..., 3:]]) for f in fr]  # premultiplied
def gray(f):  # composite on mid grey so the silhouette edge carries flow
    c = f[..., :3] + 0.5 * (1 - f[..., 3:])
    return (cv2.cvtColor(c, cv2.COLOR_BGR2GRAY) * 255).astype(np.uint8)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
dis.setFinestScale(0)
dis.setVariationalRefinementIterations(10)
gy, gx = np.mgrid[0:h, 0:fw].astype(np.float32)
def warp(img, flow, s):
    return cv2.remap(img, gx - s * flow[..., 0], gy - s * flow[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
out = []
for i in range(n):
    a, b = pm[i], pm[(i + 1) % n]
    fab = dis.calc(gray(fr[i]), gray(fr[(i + 1) % n]), None)
    fba = dis.calc(gray(fr[(i + 1) % n]), gray(fr[i]), None)
    for j in range(k):
        t = j / k
        if j == 0: out.append(a); continue
        wa = warp(a, fab, t); wb = warp(b, fba, 1 - t)
        w = min(1.0, max(0.0, (t - 0.5) * 2.5 + 0.5)); out.append((1 - w) * wa + w * wb)
res = []
for f in out:
    al = np.clip(f[..., 3:], 0, 1)
    rgb = np.where(al > 1e-3, f[..., :3] / np.maximum(al, 1e-3), 0)
    res.append(np.dstack([np.clip(rgb, 0, 1), al]))
rows = [np.hstack(res[r:r + cols] + [np.zeros_like(res[0])] * (cols - len(res[r:r + cols]))) for r in range(0, len(res), cols)]
cv2.imwrite(dst, (np.vstack(rows) * 255 + 0.5).astype(np.uint8))
print(len(res), 'frames')

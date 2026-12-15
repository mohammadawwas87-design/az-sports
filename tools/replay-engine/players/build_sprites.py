"""Cut Grok 'red/blue/yellow' players out of the grey floor and store them as reusable sprite masters."""
import cv2, numpy as np, json, os, sys
LIB = '/home/claude/channel-lib/players/lib'; os.makedirs(LIB, exist_ok=True)
SRC = '/home/claude/channel-lib/players/poses/all'

def cut(path):
    im = cv2.imread(path); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); H, S, V = [hsv[:, :, i].astype(int) for i in range(3)]
    red = ((H < 12) | (H > 168)) & (S > 110) & (V > 60); blue = (H > 95) & (H < 135) & (S > 90)
    yel = (H > 18) & (H < 40) & (S > 110) & (V > 90); dark = V < 40
    glove = (S < 40) & (V > 185)                      # white gloves (GK) or ball
    seed = (red | blue | yel | dark).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats(seed); keep = np.zeros_like(seed)
    for i in range(1, n):
        if st[i, 4] > 150: keep[lb == i] = 1
    dt = cv2.distanceTransform(1 - keep, cv2.DIST_L2, 5)
    gc = np.full(im.shape[:2], cv2.GC_PR_BGD, np.uint8)
    gc[dt > 45] = cv2.GC_BGD; gc[dt <= 12] = cv2.GC_PR_FGD; gc[keep > 0] = cv2.GC_FGD
    gc[glove & (dt > 30)] = cv2.GC_BGD                # a loose ball far from the body
    gc[glove & (dt <= 30)] = cv2.GC_PR_FGD            # gloves touching the arms
    bm = np.zeros((1, 65)); fm = np.zeros((1, 65)); cv2.grabCut(im, gc, None, bm, fm, 8, cv2.GC_INIT_WITH_MASK)
    m = ((gc == 1) | (gc == 3)).astype(np.uint8) * 255
    n, lb, st, _ = cv2.connectedComponentsWithStats(m); big = 1 + np.argmax(st[1:, 4]); m = ((lb == big) * 255).astype(np.uint8)
    # drop a ball stuck to the foot: remove near-white round blobs
    ball = ((S < 45) & (V > 175) & (m > 0)).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats(ball)
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a > 600 and 0.7 < w / max(h, 1) < 1.4 and a > 0.6 * w * h:   # round & filled → ball
            m[lb == i] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m); big = 1 + np.argmax(st[1:, 4]); m = ((lb == big) * 255).astype(np.uint8)
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); mf = np.zeros_like(m); cv2.drawContours(mf, cnts, -1, 255, -1)
    return im, cv2.GaussianBlur(mf, (3, 3), 0)

POSES = {'run': 4, 'shoot': 43, 'block': 95, 'gk_dive': 98, 'run_b': 7}
if __name__ == '__main__':
    sheet = []
    for name, idx in POSES.items():
        im, mf = cut(f'{SRC}/a{idx:03d}.jpg')
        cv2.imwrite(f'{LIB}/{name}.jpg', im); cv2.imwrite(f'{LIB}/{name}_mask.png', mf)
        v = im.copy(); v[mf < 128] = (40, 140, 40); sheet.append(cv2.resize(v, (320, 320)))
    cv2.imwrite('/tmp/lib.jpg', np.hstack(sheet))
    json.dump({k: {'src': f'grok a{v:03d}', 'facing': 'up (screen -y)'} for k, v in POSES.items()}, open(f'{LIB}/poses.json', 'w'), indent=1)
    print('ok')

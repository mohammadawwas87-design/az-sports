"""AZ kit system v2 — dress a master sprite (red shirt / blue shorts / yellow socks) as any player.
dress(pose, kit, player) -> RGBA (numpy, BGRA) cropped to the figure + anchor dict."""
import cv2, numpy as np, json
from PIL import Image, ImageDraw, ImageFont
LIB = '/home/claude/channel-lib/players/lib'
FONT = '/home/claude/channel-lib/fonts/Cairo.ttf'
DB = json.load(open('/home/claude/channel-lib/players/players.json'))

def parts(pose):
    im = cv2.imread(f'{LIB}/{pose}.jpg'); mf = cv2.imread(f'{LIB}/{pose}_mask.png', 0)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); H, S, V = [hsv[:, :, i].astype(int) for i in range(3)]
    body = mf > 128; k = np.ones((3, 3), np.uint8)
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(int); A = lab[:, :, 1] - 128; B = lab[:, :, 2] - 128
    red = body & ((H < 14) | (H > 166)) & (S > 90) & (V > 50) & (A > 42) & (A > B * 0.9 + 8)
    red = cv2.morphologyEx(red.astype(np.uint8), cv2.MORPH_CLOSE, k).astype(bool) & body
    blue = body & (H > 92) & (H < 138) & (S > 70)
    yel = body & (H > 16) & (H < 42) & (S > 90) & (V > 80)
    rest = body & ~red & ~blue & ~yel
    gloves = rest & (S < 50) & (V > 165)
    dark = (rest & (V < 58)).astype(np.uint8)
    near_sock = cv2.dilate(yel.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0
    n, lb, st, _ = cv2.connectedComponentsWithStats(dark)
    boots = np.zeros_like(body); hair = np.zeros_like(body)
    comps = [i for i in range(1, n) if st[i, 4] > 40]
    ry, rx = np.where(red); yy_, yx_ = np.where(yel)
    rc = np.array([rx.mean(), ry.mean()]); sc = np.array([yx_.mean(), yy_.mean()])
    headpt = rc + (rc - sc) / (np.linalg.norm(rc - sc) + 1e-6) * 0.55 * np.sqrt(red.sum())
    _, _, _, cen = cv2.connectedComponentsWithStats(dark)
    hid = min(comps, key=lambda i: np.linalg.norm(cen[i] - headpt)) if comps else None
    if hid is not None and np.linalg.norm(cen[hid] - headpt) > 0.6 * np.sqrt(red.sum()): hid = None
    for i in comps:
        comp = lb == i
        if i == hid: hair |= comp
        elif comp[near_sock].any(): boots |= comp
    skin = rest & ~boots & ~hair & ~gloves
    # shadowed shirt folds that slipped into 'skin': fill holes inside the shirt
    closed = cv2.morphologyEx(red.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))).astype(bool)
    fix = skin & closed & (A > 18)
    red = red | fix; skin = skin & ~fix
    # dark leftovers (shadowed limbs) are skin, not hair
    skin |= rest & (V < 58) & ~boots & ~hair
    return dict(im=im, alpha=mf, V=V.astype(float), red=red, blue=blue, yel=yel, skin=skin, hair=hair, boots=boots, gloves=gloves)

def _shade(V, region, color, gamma):
    med = np.median(V[region]) if region.any() else 128
    s = np.clip(V / med, 0.15, 1.6) ** gamma
    return np.clip(np.array(color[::-1], float)[None, None, :] * s[:, :, None], 0, 255)

def _g(c): return 1.45 if min(c) > 200 else 1.08

def dress(pose, kit, player, front=False, full=False):
    P = parts(pose); out = P['im'].astype(float).copy(); V = P['V']
    out[P['red']] = _shade(V, P['red'], kit['shirt'], _g(kit['shirt']))[P['red']]
    if kit.get('stripe'):
        ys, xs = np.where(P['red'])
        # stripes run along the body axis: use PCA of the shirt to orient them
        pts = np.stack([xs, ys], 1).astype(float); mu = pts.mean(0); _, _, vt = np.linalg.svd(pts - mu, full_matrices=False)
        axis = np.array([0.0, 1.0]) if pose.startswith('runcyc') else (vt[0] if pose != 'gk_dive' else vt[1])
        across = np.array([-axis[1], axis[0]])
        yy, xx = np.mgrid[0:V.shape[0], 0:V.shape[1]]
        proj = (xx - mu[0]) * across[0] + (yy - mu[1]) * across[1]
        w = (np.ptp((pts - mu) @ across)) / 10
        sm = P['red'] & ((np.floor(proj / max(w, 1)).astype(int) % 2) == 1)
        out[sm] = _shade(V, P['red'], kit['stripe'], 1.15)[sm]
    out[P['blue']] = _shade(V, P['blue'], kit['shorts'], _g(kit['shorts']))[P['blue']]
    out[P['yel']] = _shade(V, P['yel'], kit['socks'], _g(kit['socks']))[P['yel']]
    out[P['skin']] = _shade(V, P['skin'], player['skin'], 0.8)[P['skin']]
    out[P['hair']] = _shade(V, P['hair'], [max(18, c) for c in player['hair']['color']], 0.6)[P['hair']]
    no = str(player.get('no', ''))
    if no and pose != 'gk_dive' and not front:
        ys, xs = np.where(P['red']); cy = int(ys.min() + (ys.max() - ys.min()) * 0.45); cx = int(np.median(xs))
        hgt = int((ys.max() - ys.min()) * 0.36)
        lay = Image.new('L', (V.shape[1], V.shape[0]), 0)
        ImageDraw.Draw(lay).text((cx, cy), no, font=ImageFont.truetype(FONT, hgt), fill=255, anchor='mm', stroke_width=max(2, hgt // 14), stroke_fill=255)
        nm = (np.array(lay) > 128) & P['red']
        out[nm] = _shade(V, P['red'], kit['numcol'], 1.0)[nm]
    a = P['alpha']
    if full: return np.dstack([out.astype(np.uint8), a]), None
    ys, xs = np.where(a > 10); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([out.astype(np.uint8), a])[y0:y1, x0:x1]
    # anchor = where the body meets the grass (feet) in sprite pixels; dive: body centre
    if pose == 'gk_dive': anc = (rgba.shape[1] / 2, rgba.shape[0] / 2)
    else:
        bt = P['boots'][y0:y1, x0:x1]; by, bx = np.where(bt) if bt.any() else (np.array([rgba.shape[0]]), np.array([rgba.shape[1] / 2]))
        anc = (float(bx.mean()), float(by.max()))
    return rgba, {'ax': anc[0], 'ay': anc[1], 'w': rgba.shape[1], 'h': rgba.shape[0]}

def build_cast(scene, poses_needed, outdir):
    import os; os.makedirs(outdir, exist_ok=True); meta = {}
    for pid, poses in poses_needed.items():
        pl = DB['players'][pid]; team = pl['team']
        kit = DB['kits'][{'KSA': 'KSA_2022', 'ARG': 'ARG_2022', 'ARG_GK': 'ARG_GK_2022'}[team]]
        for pose in poses:
            front = pose.endswith('_front'); base = pose.replace('_front', '')
            rgba, m = dress(base, kit, pl, front=front)
            cv2.imwrite(f'{outdir}/{pid}_{pose}.png', rgba); meta[f'{pid}_{pose}'] = m
    json.dump(meta, open(f'{outdir}/meta.json', 'w'), indent=1)
    return meta

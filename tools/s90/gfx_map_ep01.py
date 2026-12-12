"""يستخرج جرافيكس جمل راشد (R) من جدول build_ep01.py ويولّد ملفات PNG: python3 gfx_map_ep01.py WORKDIR OUT.json"""
import sys, os, json
W, OUTJ = sys.argv[1], sys.argv[2]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_ep01.py')).read().split('\n')
end = next(i for i, l in enumerate(src) if l.startswith(']'))
st0 = next(i for i, l in enumerate(src) if l.startswith('def _stand')); st1 = next(i for i, l in enumerate(src) if l.startswith('def _end'))
sys.argv = ['x', W, '/dev/null']
g = {'__file__': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_ep01.py'), '__name__': 'gx'}
exec('\n'.join(src[:end + 1] + src[st0:st1]), g)
sm = {'__STAND1__': 1, '__STAND2__': 2, '__STAND__': 3}
out = {}
for n, kind, s, d, gf, fx in g['S']:
    if kind != 'R': continue
    L = []
    for p, a, b in gf:
        if p in sm:
            q = f"{W}/gfx/stand{sm[p]}.png"; g['_stand'](q, sm[p]); p = q
        L.append([p, a, b])
    out[s] = L
json.dump(out, open(OUTJ, 'w'), ensure_ascii=False, indent=0); print(len(out))

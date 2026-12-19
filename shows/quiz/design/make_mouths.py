"""Generate 7 Rhubarb-style mouth shapes (X,A,B,C,D,E,F) for each quiz character.
Usage: python3 make_mouths.py  -> mouths/<char>_<V>.svg + mouths/<char>_mouths.svg (defs sheet)"""
import re, pathlib
CH = {  # cx, cy in head coords, scale, outline color
 'azro':  dict(cx=300, cy=398, s=1.0,  line='#8A4B33'),
 'razin': dict(cx=304, cy=412, s=0.92, line='#7A4E34'),
 'kawra': dict(cx=300, cy=455, s=1.05, line='#0B1030'),
}
IN, TEETH, TONGUE = '#5A1E24', '#FFFFFF', '#B3474F'
def shapes(line):
    sw = 'stroke="%s" stroke-width="4" stroke-linejoin="round"' % line
    return {
     'X': f'<path d="M-30 -2 Q0 10 30 -2" fill="none" stroke="{line}" stroke-width="5" stroke-linecap="round"/>',
     'A': f'<path d="M-28 0 Q0 5 28 0" fill="none" stroke="{line}" stroke-width="7" stroke-linecap="round"/><path d="M-20 -5 Q0 -8 20 -5" fill="none" stroke="{line}" stroke-width="3" stroke-linecap="round" opacity="0.5"/>',
     'B': f'<path d="M-26 -4 Q0 -8 26 -4 Q20 8 0 9 Q-20 8 -26 -4 Z" fill="{IN}" {sw}/><path d="M-20 -4 Q0 -7 20 -4 L19 0 Q0 -2 -19 0 Z" fill="{TEETH}"/>',
     'C': f'<path d="M-34 -6 Q0 -10 34 -6 Q26 16 0 17 Q-26 16 -34 -6 Z" fill="{IN}" {sw}/><path d="M-28 -6 Q0 -9 28 -6 L27 0 Q0 -3 -27 0 Z" fill="{TEETH}"/>',
     'D': f'<path d="M-30 -10 Q0 -14 30 -10 Q30 22 0 30 Q-30 22 -30 -10 Z" fill="{IN}" {sw}/><path d="M-24 -10 Q0 -13 24 -10 L23 -3 Q0 -6 -23 -3 Z" fill="{TEETH}"/><path d="M-16 22 Q0 12 16 22 Q8 28 0 28 Q-8 28 -16 22 Z" fill="{TONGUE}"/>',
     'E': f'<ellipse cx="0" cy="4" rx="17" ry="20" fill="{IN}" {sw}/><path d="M-11 -9 Q0 -13 11 -9 L10 -5 Q0 -8 -10 -5 Z" fill="{TEETH}"/>',
     'F': f'<ellipse cx="0" cy="3" rx="10" ry="11" fill="{IN}" stroke="{line}" stroke-width="6"/>',
    }
def group(ch, v):
    c = CH[ch]
    return f'<g id="mouth" data-viseme="{v}" transform="translate({c["cx"]} {c["cy"]}) scale({c["s"]})">{shapes(c["line"])[v]}</g>'
out = pathlib.Path('mouths')
for ch in CH:
    src = pathlib.Path(f'{ch}.svg').read_text()
    for v in 'XABCDEF':
        s = re.sub(r'<g id="mouth">.*?</g>', group(ch, v), src, count=1, flags=re.S)
        (out / f'{ch}_{v}.svg').write_text(s)
print('ok')

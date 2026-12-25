#!/usr/bin/env python3
"""글꼴을 사이트에 맞게 나눈다. 글꼴 원본이나 화면 문구가 크게 바뀌었을 때만 다시 돌린다.

pip install fonttools brotli
python3 tools/build-fonts.py <원본 폴더> <Google Fonts CSS>

원본 폴더: https://github.com/google/fonts 의 ofl/gothica1, ofl/bricolagegrotesque 에 있는 ttf.
Google Fonts CSS: Gothic A1의 css2 응답. 한글을 자주 쓰는 순서로 묶어 둔 것만 빌려 쓴다(뒤에 나올수록 자주 쓴다).
화면에 이미 있는 글자는 첫 조각(site)에 모으고, 나머지는 필요할 때만 받는 조각으로 나눈다.
"""
import hashlib, io, pathlib, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/vendor/fonts'
src, slices = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]).read_text()

def pack(font, chars):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'tnum']; o.hinting = False; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(unicodes=chars); s.subset(font); b = io.BytesIO(); font.flavor = 'woff2'; font.save(b); return b.getvalue()

def ranges(chars):
    out, L = [], sorted(chars)
    while L:
        i = 0
        while i + 1 < len(L) and L[i + 1] == L[i] + 1: i += 1
        out.append(f'U+{L[0]:X}' + (f'-{L[i]:X}' if i else '')); L = L[i + 1:]
    return ','.join(out)

files = [ROOT / 'public/index.html', *(ROOT / 'public/js').rglob('*.js'), *(ROOT / 'server').glob('*.js')]
text = ''.join(f.read_text() for f in files if f.name != 'puzzles.js')
site = {*map(ord, text), *range(0x20, 0x7f), *map(ord, '·…‘’“”–—×→←↑↓′″°')} - {10}
site = {c for c in site if c >= 0x20}

# 자주 쓰는 글자부터
blocks = [b for b in slices.split('@font-face') if "'Gothic A1'" in b and 'font-weight: 500' in b]
seen, rest = set(site), []
for block in reversed(blocks):
    for r in re.search(r'unicode-range: ([^;]+);', block)[1].split(','):
        a, _, b = r.strip()[2:].partition('-')
        for c in range(int(a, 16), int(b or a, 16) + 1):
            if 0xac00 <= c <= 0xd7a3 and c not in seen: seen.add(c); rest.append(c)

css = ['/* tools/build-fonts.py가 만든 파일. 손으로 고치지 않는다. 라이선스는 이 폴더의 OFL 파일 두 개에 있다 */']
def face(name, weight, tag, data, chars=None):
    file = f'{tag}.{hashlib.sha256(data).hexdigest()[:10]}.woff2'; (OUT / file).write_bytes(data)
    css.append(f'@font-face{{font-family:"{name}";font-weight:{weight};font-display:swap;src:url({file}) format("woff2")' + (f';unicode-range:{ranges(chars)}' if chars else '') + '}')
    print(file, len(data) // 1024, 'KB', len(chars or []))

for f in OUT.glob('*.woff2'): f.unlink()
for file, weight, tag in (('GothicA1-Medium.ttf', '100 599', 'gothic-500'), ('GothicA1-ExtraBold.ttf', '600 900', 'gothic-800')):
    have = set(TTFont(src / file).getBestCmap()); hangul = [c for c in rest if c in have]
    parts, at = [('site', site & have, None)], 0
    for n, size in enumerate((300, 400, 600, 900), 1): parts.append((f'more{n}', set(hangul[at:at + size]), None)); at += size
    # 드문 글자는 가나다 순서로 셋. 같은 글자가 겹치면 뒤에 쓴 규칙이 이기므로, 범위를 통째로 적고 맨 앞에 둔다
    rare, edge = set(hangul[at:]), (0xac00, 0xba00, 0xc900, 0xd7a4)
    parts += [(f'rare{i + 1}', {c for c in rare if edge[i] <= c < edge[i + 1]}, range(edge[i], edge[i + 1])) for i in range(3)]
    for name, chars, span in reversed(parts): face('Gothic A1', weight, f'{tag}-{name}', pack(TTFont(src / file), chars), span or chars)
brand = instantiateVariableFont(TTFont(src / 'BricolageGrotesque[opsz,wdth,wght].ttf'), {'wght': 700, 'wdth': 100, 'opsz': 14})
face('Bricolage Grotesque', '700', 'bricolage-brand', pack(brand, set(map(ord, 'easymate EASYMATE'))))
(OUT / 'fonts.css').write_text('\n'.join(css) + '\n')

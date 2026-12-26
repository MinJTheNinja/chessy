#!/usr/bin/env python3
"""글꼴을 사이트에 맞게 나눈다. 글꼴 원본이나 화면 문구가 크게 바뀌었을 때만 다시 돌린다.

pip install fonttools brotli
python3 tools/build-fonts.py <원본 폴더>

제목 글꼴 원본은 tools/head-font에 있다. 원본 폴더: PretendardVariable.ttf(npm pretendard).
이름이 지정된 OFL이라, 나눈 파일에는 원래 이름을 쓰지 않고 Easymate Text로 부른다.
화면에 이미 있는 글자는 첫 조각(site)에 모으고, 나머지는 필요할 때만 받는 조각으로 나눈다. 자주 쓰는 순서는 지금 fonts.css의 조각에서 읽는다.
"""
import hashlib, io, pathlib, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/vendor/fonts'
src, old = pathlib.Path(sys.argv[1]), (OUT / 'fonts.css').read_text()

def pack(font, chars, name):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'tnum']; o.hinting = False; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(unicodes=chars); s.subset(font)
    for n in font['name'].names:
        if n.nameID in (1, 3, 4, 6, 16, 25): n.string = name.replace(' ', '')
    b = io.BytesIO(); font.flavor = 'woff2'; font.save(b); return b.getvalue()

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

# 자주 쓰는 글자부터. 그 밖의 한글은 가나다 순서로 뒤에 붙인다
seen, rest = set(site), []
def add(c):
    if 0xac00 <= c <= 0xd7a3 and c not in seen: seen.add(c); rest.append(c)
for tag in ('site', 'more1', 'more2', 'more3', 'more4'):
    m = re.search(rf'-{tag}\.[^}}]*unicode-range:([^;}}]+)', old)
    for r in m[1].split(',') if m else []:
        a, _, b = r.strip()[2:].partition('-')
        for c in range(int(a, 16), int(b or a, 16) + 1): add(c)
for c in range(0xac00, 0xd7a4): add(c)

css = ['/* tools/build-fonts.py가 만든 파일. 손으로 고치지 않는다. 라이선스는 이 폴더의 OFL 파일에 있다 */']
def face(name, weight, tag, data, chars=None):
    file = f'{tag}.{hashlib.sha256(data).hexdigest()[:10]}.woff2'; (OUT / file).write_bytes(data)
    css.append(f'@font-face{{font-family:"{name}";font-weight:{weight};font-display:swap;src:url({file}) format("woff2")' + (f';unicode-range:{ranges(chars)}' if chars else '') + '}')
    print(file, len(data) // 1024, 'KB', len(chars or []))

for f in OUT.glob('*.woff2'): f.unlink()
slim = io.BytesIO(); instantiateVariableFont(TTFont(src / 'PretendardVariable.ttf'), {'wght': (400, 800)}).save(slim)
def text_font(): return TTFont(io.BytesIO(slim.getvalue()))
for name, weight, tag, load in (('Easymate Text', '400 800', 'text', text_font),):
    have = set(load().getBestCmap()); hangul = [c for c in rest if c in have]
    parts, at = [('site', site & have, None)], 0
    for n, size in enumerate((300, 400, 600, 900), 1): parts.append((f'more{n}', set(hangul[at:at + size]), None)); at += size
    # 드문 글자는 가나다 순서로 셋. 같은 글자가 겹치면 뒤에 쓴 규칙이 이기므로, 범위를 통째로 적고 맨 앞에 둔다
    rare, edge = set(hangul[at:]), (0xac00, 0xba00, 0xc900, 0xd7a4)
    parts += [(f'rare{i + 1}', {c for c in rare if edge[i] <= c < edge[i + 1]}, range(edge[i], edge[i + 1])) for i in range(3)]
    for part, chars, span in reversed(parts):
        if chars: face(name, weight, f'{tag}-{part}', pack(load(), chars, name), span or chars)
# 제목 글꼴은 직접 그린 것이다(tools/head-font/make.py). 없는 글자는 본문 글꼴이 대신한다
def head_font(): return TTFont(ROOT / 'tools/head-font/easymate-head.woff2')
own = set(head_font().getBestCmap())
for part, chars in (('rest', own - site), ('site', own & site)): face('Easymate Head', '100 900', f'head-{part}', pack(head_font(), chars, 'Easymate Head'), chars)
(OUT / 'fonts.css').write_text('\n'.join(css) + '\n')

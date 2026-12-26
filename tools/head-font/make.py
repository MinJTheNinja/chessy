#!/usr/bin/env python3
"""EasyMate 자체 글꼴 시안. 자모의 뼈대(중심선)를 직접 그리고, 굵기와 끝 모양만 달리해 세 벌을 만든다.
다른 글꼴의 윤곽은 쓰지 않는다.   python3 make.py <나올 폴더> [all]"""
import sys, math, pathlib
from shapely.geometry import LineString, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

STYLE = {
  'Pawn':   dict(w=126, k=.90, cap='round', frame='square', trim=None, sq=2.0),
  'Rook':   dict(w=142, k=.82, cap='flat',  frame='square', trim=('bevel', 40), sq=2.7),
  'Knight': dict(w=122, k=.90, cap='flat',  frame='free',   trim=('round', 16), sq=2.0),
}
def bez(p0, p1, p2, n=14): return [((1-t)**2*p0[0]+2*t*(1-t)*p1[0]+t*t*p2[0], (1-t)**2*p0[1]+2*t*(1-t)*p1[1]+t*t*p2[1]) for t in (i/n for i in range(n+1))]
def arc(cx, cy, rx, ry, a, b, n=40): return [(cx+rx*math.cos(math.radians(a+(b-a)*i/n)), cy+ry*math.sin(math.radians(a+(b-a)*i/n))) for i in range(n+1)]
def ring(cx, cy, rx, ry, sq=2.0, n=72):  # sq가 클수록 네모에 가까운 동그라미
    f = lambda v: math.copysign(abs(v)**(2/sq), v)
    return ('ring', [(cx+rx*f(math.cos(2*math.pi*i/n)), cy+ry*f(math.sin(2*math.pi*i/n))) for i in range(n)])

# ---- 자음: 0~1 상자 안의 중심선. y는 아래로 -----------------------------------------
def cons(j, pos, sq):
    """pos: v 세로모음 옆, h 가로모음 위, f 받침"""
    L = lambda *p: ('line', list(p)); box = ('ring', [(0,0),(1,0),(1,1),(0,1)])
    def giyeok(y0=0):
        if pos == 'v': return [('line', [(0,y0),(1,y0)] + bez((1,y0),(.98,.68),(.08,1))[1:])]
        if pos == 'h': return [('line', [(0,y0),(1,y0)] + bez((1,y0),(1,.6),(.93,1))[1:])]
        return [L((0,y0),(1,y0),(1,1))]
    def legs(top, split=.38):
        s = top + (1-top)*split
        return [('line', bez((.5,top),(.5,top+(1-top)*.62),(0,1))), ('line', bez((.5,s),(.62,top+(1-top)*.74),(1,1)))]
    return {
      'ㄱ': giyeok(), 'ㄴ': [L((0,0),(0,1),(1,1))], 'ㄷ': [L((1,0),(0,0),(0,1),(1,1))],
      'ㄹ': [L((0,0),(1,0),(1,.5),(0,.5),(0,1),(1,1))], 'ㅁ': [box],
      'ㅂ': [L((0,0),(0,1),(1,1),(1,0)), L((0,.47),(1,.47))],
      'ㅅ': legs(0), 'ㅇ': [ring(.5,.5,.5,.5,sq)], 'ㅈ': [L((.04,0),(.96,0))]+legs(0),
      'ㅊ': [L((.3,0),(.7,0)), L((.04,.3),(.96,.3))]+legs(.3),
      'ㅋ': giyeok()+[L((.02,.48),(.9 if pos=='v' else .97,.45 if pos=='v' else .48))],
      'ㅌ': [L((1,0),(0,0),(0,1),(1,1)), L((0,.5),(.96,.5))],
      'ㅍ': [L((0,0),(1,0)), L((0,1),(1,1)), L((.27,0),(.27,1)), L((.73,0),(.73,1))],
      'ㅎ': [L((.3,0),(.7,0)), L((0,.29),(1,.29)), ring(.5,.77,.33,.25,sq)],
    }[j]
PAIR = {'ㄲ':'ㄱㄱ','ㄸ':'ㄷㄷ','ㅃ':'ㅂㅂ','ㅆ':'ㅅㅅ','ㅉ':'ㅈㅈ','ㄳ':'ㄱㅅ','ㄵ':'ㄴㅈ','ㄶ':'ㄴㅎ','ㄺ':'ㄹㄱ','ㄻ':'ㄹㅁ','ㄼ':'ㄹㅂ','ㄽ':'ㄹㅅ','ㄾ':'ㄹㅌ','ㄿ':'ㄹㅍ','ㅀ':'ㄹㅎ','ㅄ':'ㅂㅅ'}
def place(strokes, x0, y0, x1, y1): return [(t, [(x0+(x1-x0)*x, y0+(y1-y0)*y) for x, y in p]) for t, p in strokes]
NARROW = {'ㅇ': (.0, .0), 'ㅅ': (-.04, -.04)}
def put(j, pos, b, sq, gap):
    x0, y0, x1, y1 = b
    if j in PAIR:
        a, c = PAIR[j]; m = (x0+x1)/2; g = gap/2
        # 같은 모음 옆이라도 겹자음은 다리를 덜 눕힌다
        p = 'h' if pos == 'v' else pos
        return place(cons(a, p, sq), x0-10, y0, m-g, y1) + place(cons(c, p, sq), m+g, y0, x1+10, y1)
    return place(cons(j, pos, sq), x0, y0, x1, y1)

CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'; JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'; JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'
MIX = {'ㅘ':'ㅗㅏ','ㅙ':'ㅗㅐ','ㅚ':'ㅗㅣ','ㅝ':'ㅜㅓ','ㅞ':'ㅜㅔ','ㅟ':'ㅜㅣ','ㅢ':'ㅡㅣ'}
def L(*p): return ('line', list(p))
def upright(v, y0, y1, R=0):
    """세로 모음. 가장 왼쪽 획의 x를 함께 돌려줘 자음 너비를 정한다"""
    m = y0+(y1-y0)*.49; a, b = y0+(y1-y0)*.36, y0+(y1-y0)*.62; s, e = 655+R, 815+R
    if v == 'ㅣ': return [L((735+R,y0),(735+R,y1))], 735+R
    if v == 'ㅏ': return [L((s,y0),(s,y1)), L((s,m),(e+12,m))], s
    if v == 'ㅑ': return [L((s,y0),(s,y1)), L((s,a),(e+12,a)), L((s,b),(e+12,b))], s
    if v == 'ㅓ': return [L((745+R,y0),(745+R,y1)), L((585+R,m),(745+R,m))], 600+R
    if v == 'ㅕ': return [L((745+R,y0),(745+R,y1)), L((585+R,a),(745+R,a)), L((585+R,b),(745+R,b))], 600+R
    if v == 'ㅐ': return [L((596+R,y0+22),(596+R,y1-22)), L((782+R,y0),(782+R,y1)), L((596+R,m),(782+R,m))], 596+R
    if v == 'ㅒ': return [L((596+R,y0+22),(596+R,y1-22)), L((782+R,y0),(782+R,y1)), L((596+R,a),(782+R,a)), L((596+R,b),(782+R,b))], 596+R
    if v == 'ㅔ': return [L((628+R,y0+22),(628+R,y1-22)), L((796+R,y0),(796+R,y1)), L((500+R,m),(628+R,m))], 520+R
    if v == 'ㅖ': return [L((628+R,y0+22),(628+R,y1-22)), L((796+R,y0),(796+R,y1)), L((500+R,a),(628+R,a)), L((500+R,b),(628+R,b))], 520+R
def flat(v, x0, x1, y, t):
    """가로 모음. y는 긴 가로획, t는 짧은 획 길이"""
    c = (x0+x1)/2; d = (x1-x0)*.17; bar = L((x0,y),(x1,y))
    return {'ㅡ': [bar], 'ㅗ': [bar, L((c,y-t),(c,y))], 'ㅛ': [bar, L((c-d,y-t),(c-d,y)), L((c+d,y-t),(c+d,y))],
            'ㅜ': [bar, L((c,y),(c,y+t))], 'ㅠ': [bar, L((c-d,y),(c-d,y+t)), L((c+d,y),(c+d,y+t))]}[v]
HEAVY = set('ㄹㅂㅎㅊㅌㅍㅋ')
def wide(c, x0, x1):  # 동그라미와 사람인은 조금 좁힌다
    return (x0+18, x1-12) if c == 'ㅇ' else (x0, x1)
def syllable(ch, st):
    n = ord(ch)-0xac00; c, v, f = CHO[n//588], JUNG[n%588//28], JONG[n%28].strip(); free = st['frame'] == 'free'
    sq = st['sq']; w = st['w']; S = []; dense = 1.0
    up, down = (v in 'ㅜㅠ'), v in 'ㅗㅛ'
    if free:  # 탈네모틀: 첫소리와 모음은 늘 같은 자리, 받침만 아래로 내려온다
        if v in MIX:
            a, b = MIX[v]; V, lim = upright(b, 20, 640); y = 540 if a != 'ㅜ' else 490
            S += V + flat(a, 45, 560 if b not in 'ㅓㅔ' else 470, y, 105); x = wide(c, 110, 460 if b not in 'ㅓㅔ' else 410); S += put(c, 'h', (x[0], 80, x[1], 335), sq, 95); dense = .9
        elif v in 'ㅗㅛㅜㅠㅡ':
            y = 575 if not up else 480; x = wide(c, 190, 665); S += put(c, 'h', (x[0], 75, x[1], 330 if v != 'ㅡ' else 390), sq, 105) + flat(v, 45, 810, y, 115 if not up else 160)
        else:
            V, lim = upright(v, 20, 640); x = wide(c, 85, lim-(165 if v not in 'ㅔㅖ' else 130)); S += V + put(c, 'v', (x[0], 110, x[1], 540), sq, 90)
        if f: S += put(f, 'f', (215, 755, 700, 1015), sq, 100); dense *= .96
    elif v in MIX:
        a, b = MIX[v]; narrow = b in 'ㅓㅔ'; xr = 480 if narrow else 565
        if f:
            V, lim = upright(b, 0, 510); y = 455 if a != 'ㅜ' else 385; S += V + flat(a, 40, xr, y, 90 if a != 'ㅜ' else 85); x = wide(c, 105, xr-95); S += put(c, 'h', (x[0], 45, x[1], 250), sq, 85) + put(f, 'f', (205, 625, 780, 835), sq, 100); dense = .8
        else:
            V, lim = upright(b, 0, 860); y = 670 if a != 'ㅜ' else 585; S += V + flat(a, 40, xr, y, 140 if a != 'ㅜ' else 175); x = wide(c, 100, xr-85); S += put(c, 'h', (x[0], 75, x[1], 405), sq, 90); dense = .92
    elif v in 'ㅗㅛㅜㅠㅡ':
        if f:
            y = 470 if down else 385 if up else 430; x = wide(c, 180, 680); S += put(c, 'h', (x[0], 25, x[1], 240 if down or up else 285), sq, 105) + flat(v, 35, 825, y, 105 if down else 110) + put(f, 'f', (185, 640 if down else 625, 680, 840), sq, 105); dense = .8 if up or down else .86
        else:
            y = 725 if down else 575 if up else 690; x = wide(c, 170, 690); S += put(c, 'h', (x[0], 50, x[1], 420 if v != 'ㅡ' else 470), sq, 110) + flat(v, 35, 825, y, 165 if down else 255); dense = .96
    else:
        g = 165 if v not in 'ㅔㅖ' else 125
        if f:
            V, lim = upright(v, 0, 500); x = wide(c, 85, lim-g); S += V + put(c, 'v', (x[0], 55, x[1], 410), sq, 85) + put(f, 'f', (215, 625, 780, 835), sq, 105); dense = .88
        else:
            V, lim = upright(v, 0, 860); x = wide(c, 80, lim-g); S += V + put(c, 'v', (x[0], 130, x[1], 645), sq, 90)
    if c in HEAVY or f in HEAVY: dense *= .95
    if c in PAIR or f in PAIR: dense *= .86
    if v in 'ㅐㅒㅔㅖㅙㅞ': dense *= .93
    return S, w*(1-(1-dense)*.78)

# ---- 라틴, 숫자, 부호: 기준선 y=0(위로), 소문자 높이 540, 대문자 730 ------------------
X, H, D = 500, 700, -190
def latin(sq=2.0):
    r = 235; O = lambda cx=r, cy=X/2, rx=r, ry=X/2: ring(cx, cy, rx, ry, sq)
    def arc(cx, cy, rx, ry, a, b, n=48):  # 룩은 둥근 글자도 네모에 가깝게
        f = lambda v: math.copysign(abs(v)**(2/sq), v); t = [math.radians(a+(b-a)*i/n) for i in range(n+1)]
        return [(cx+rx*f(math.cos(x)), cy+ry*f(math.sin(x))) for x in t]
    l = L; G = {}
    G['o'] = [O()]; G['a'] = [O(), l((2*r,X),(2*r,0))]; G['d'] = [O(), l((2*r,H+20),(2*r,0))]; G['b'] = [O(), l((0,H+20),(0,0))]; G['p'] = [O(), l((0,X),(0,D))]; G['q'] = [O(), l((2*r,X),(2*r,D))]
    G['g'] = [O(), ('line', [(2*r,X)]+[(2*r,-20)]+arc(r,-20,r,175,0,-150)[1:])]
    G['c'] = [('line', arc(r,X/2,r,X/2,48,312))]; G['e'] = [('line', [(6,X/2-8),(2*r,X/2-8)]+arc(r,X/2,r,X/2,0,312)[1:])]
    G['l'] = [l((0,H+20),(0,0))]; G['i'] = [l((0,X),(0,0)), ('dot',[(0,X+175)])]; G['j'] = [('line',[(90,X),(90,-60)]+arc(-30,-60,120,125,0,-90)[1:]), ('dot',[(90,X+175)])]
    n = lambda x, q: ('line', [(x,0)]+[(x,X-q)]+arc(x+q,X-q,q,q,180,0)[1:]+[(x+2*q,0)])
    G['n'] = [l((0,X),(0,0)), n(0,200)]; G['h'] = [l((0,H+20),(0,0)), n(0,200)]; G['m'] = [l((0,X),(0,0)), n(0,172), n(344,172)]
    G['u'] = [('line',[(0,X),(0,200)]+arc(200,200,200,200,180,360)[1:]+[(400,X)]), l((400,X),(400,0))]
    G['r'] = [l((0,X),(0,0)), ('line',[(0,X-190)]+arc(190,X-190,190,190,180,82)[1:])]
    G['t'] = [('line',[(110,H-40),(110,130)]+arc(240,130,130,130,180,275)[1:]), l((-20,X),(255,X))]; G['f'] = [('line',[(110,0),(110,H-140)]+arc(245,H-140,135,150,180,88)[1:]), l((-15,X),(245,X))]
    G['s'] = [('line', arc(180,X*.745,172,X*.255,35,270)+arc(180,X*.245,186,X*.245,90,-145)[1:])]
    G['v'] = [l((0,X),(205,0),(410,X))]; G['y'] = [l((0,X),(210,0)), l((420,X),(210,0),(115,D))]; G['w'] = [l((0,X),(160,0),(320,X),(480,0),(640,X))]; G['x'] = [l((0,X),(400,0)), l((400,X),(0,0))]; G['z'] = [l((0,X),(370,X),(0,0),(380,0))]; G['k'] = [l((0,H+20),(0,0)), l((370,X),(20,190)), l((150,300),(390,0))]
    c = lambda a, b: ('line', arc(300,H/2,300,H/2,a,b))
    G['O'] = [ring(310,H/2,310,H/2,sq)]; G['C'] = [c(48,312)]; G['G'] = [('line', arc(300,H/2,300,H/2,48,360)), l((330,H/2-10),(600,H/2-10))]; G['Q'] = G['O']+[l((380,190),(600,-20))]
    G['E'] = [l((420,H),(0,H),(0,0),(430,0)), l((0,H/2+10),(385,H/2+10))]; G['F'] = [l((420,H),(0,H),(0,0)), l((0,H/2),(380,H/2))]; G['L'] = [l((0,H),(0,0),(400,0))]; G['I'] = [l((0,H),(0,0))]
    G['A'] = [l((0,0),(290,H),(580,0)), l((105,215),(475,215))]; G['M'] = [l((0,0),(0,H),(320,150),(640,H),(640,0))]; G['N'] = [l((0,0),(0,H),(500,0),(500,H))]; G['T'] = [l((0,H),(540,H)), l((270,H),(270,0))]; G['H'] = [l((0,H),(0,0)), l((500,H),(500,0)), l((0,H/2),(500,H/2))]
    pb = lambda y0, y1, x=250: ('line', [(0,y1),(x,y1)]+arc(x,(y0+y1)/2,190,(y1-y0)/2,90,-90)[1:]+[(0,y0)])
    G['P'] = [l((0,H),(0,0)), pb(290,H)]; G['R'] = G['P']+[l((230,290),(440,0))]; G['B'] = [l((0,H),(0,0)), pb(370,H,220), pb(0,370,260)]; G['D'] = [l((0,H),(0,0)), ('line',[(0,H),(200,H)]+arc(200,H/2,330,H/2,90,-90)[1:]+[(0,0)])]
    G['U'] = [('line',[(0,H),(0,240)]+arc(250,240,250,240,180,360)[1:]+[(500,H)])]; G['S'] = [('line', arc(230,H*.745,215,H*.255,30,270)+arc(230,H*.245,235,H*.245,90,-150)[1:])]; G['K'] = [l((0,H),(0,0)), l((480,H),(10,240)), l((190,400),(500,0))]
    G['V'] = [l((0,H),(280,0),(560,H))]; G['X'] = [l((0,H),(510,0)), l((510,H),(0,0))]; G['Y'] = [l((0,H),(260,320),(520,H)), l((260,320),(260,0))]; G['Z'] = [l((0,H),(480,H),(0,0),(490,0))]; G['W'] = [l((0,H),(210,0),(420,H),(630,0),(840,H))]; G['J'] = [('line',[(320,H),(320,200)]+arc(150,200,170,200,0,-165)[1:])]
    G['0'] = [ring(230,H/2,230,H/2,sq)]; G['1'] = [l((0,H-130),(170,H),(170,0))]; G['2'] = [('line', arc(215,H-205,205,205,165,-28)+[(0,0),(440,0)])]
    G['3'] = [('line', arc(205,H*.755,185,H*.245,150,-90)+arc(205,H*.255,218,H*.255,90,-155)[1:])]; G['4'] = [l((330,0),(330,H),(0,190),(465,190))]
    G['5'] = [('line',[(400,H),(60,H),(35,370)]+arc(210,225,225,225,130,-150))]; G['6'] = [ring(225,215,225,215,sq), ('line', bez((340,H),(20,480),(1,215)))]; G['7'] = [l((0,H),(425,H),(140,0))]
    G['8'] = [ring(220,H*.76,180,H*.24,sq), ring(220,H*.26,220,H*.26,sq)]; G['9'] = [ring(225,H-215,225,215,sq), ('line', bez((110,0),(430,220),(449,H-215)))]
    G['.'] = [('dot',[(0,10)])]; G[','] = [l((20,20),(-25,-125))]; G['!'] = [l((0,H),(0,215)), ('dot',[(0,10)])]; G['?'] = [('line', arc(190,H-185,185,185,170,-45)+bez((321,H-316),(190,340),(190,225))[1:]), ('dot',[(190,10)])]; G[':'] = [('dot',[(0,10)]), ('dot',[(0,380)])]
    G['·'] = [('dot',[(0,300)])]; G['-'] = [l((0,265),(240,265))]; G['/'] = [l((0,-60),(260,H+40))]; G['+'] = [l((0,310),(400,310)), l((200,110),(200,510))]; G['('] = [('line', arc(320,H/2-10,320,470,130,230))]; G[')'] = [('line', arc(-320,H/2-10,320,470,50,-50))]
    q = lambda x, s: l((x+30*s,H+30),(x-30*s,H-135)); G['’'] = [q(0,1)]; G['‘'] = [q(0,-1)]; G['”'] = [q(0,1), q(170,1)]; G['“'] = [q(0,-1), q(170,-1)]; G["'"] = [l((0,H+30),(0,H-135))]; G['"'] = [l((0,H+30),(0,H-135)), l((160,H+30),(160,H-135))]
    G['%'] = [ring(130,H-150,130,150,sq), ring(560,150,130,150,sq), l((560,H),(130,0))]
    return G

def tight(strokes, w, k):
    # 가로획이 겹겹이 놓인 글자는 세로획 굵기를 지키고 가로획만 얇게 해서 틈을 남긴다
    ys = sorted({(round(p[i][1]), round(min(p[i][0], p[i+1][0])), round(max(p[i][0], p[i+1][0]))) for t, p in strokes if t != 'dot' for i in range(len(p)-1) if abs(p[i][1]-p[i+1][1]) < 1 and abs(p[i][0]-p[i+1][0]) > 60} | {(round(y), round(min(x for x, _ in p)), round(max(x for x, _ in p))) for t, p in strokes if t == 'ring' for y in (min(y for _, y in p), max(y for _, y in p))})
    d = [b[0]-a[0] for a in ys for b in ys if b[0]-a[0] > 40 and min(a[2], b[2])-max(a[1], b[1]) > 50]
    return max(k*.74, min(k, .80*min(d)/w)) if d else k
def draw(strokes, w, st, latin=False):
    k = st['k'] if latin else tight(strokes, w, st['k']); out = []; rnd = st['cap'] == 'round'
    for t, p in strokes:
        q = [(x, y/k) for x, y in p]
        if t == 'dot': s = LineString([q[0], (q[0][0]+.1, q[0][1])]).buffer(w*.62, quad_segs=14) if rnd or st['trim'][0] == 'round' else LineString([(q[0][0]-w*.56, q[0][1]), (q[0][0]+w*.56, q[0][1])]).buffer(w*.56, cap_style='flat')
        elif t == 'ring':
            P = Polygon(q); s = P.buffer(w/2, join_style='round' if rnd else 'mitre', quad_segs=10).difference(P.buffer(-w/2, join_style='mitre'))
        else:
            if not rnd:  # 가로획에 닿는 획은 끝을 조금 넘겨 틈이 없게
                pass
            s = LineString(q).buffer(w/2, cap_style='square' if latin and not rnd else st['cap'], join_style='round' if rnd else 'mitre', mitre_limit=2.2, quad_segs=10)
        out.append(s)
    g = unary_union(out)
    if st['trim']: kind, r = st['trim']; r = min(r, w*.3*k/st['k']); g = g.buffer(-r, join_style='mitre').buffer(r, join_style=kind, quad_segs=6)
    return affinity.scale(g, 1, k, origin=(0, 0)).simplify(.6)

def glyph(g):
    pen = TTGlyphPen(None)
    for P in (g.geoms if isinstance(g, MultiPolygon) else [g]):
        for i, ringc in enumerate([P.exterior, *P.interiors]):
            c = list(ringc.coords)[:-1]; ccw = ringc.is_ccw
            if ccw == (i == 0): c = c[::-1]
            c = [(round(x), round(y)) for x, y in c]; c = [a for j, a in enumerate(c) if a != c[j-1]]
            pen.moveTo(c[0]); [pen.lineTo(a) for a in c[1:]]; pen.closePath()
    return pen.glyph()

def build(name, chars, out):
    st = STYLE[name]; gl = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}; adv = {'.notdef': 500, 'space': 250}; cmap = {32: 'space', 160: 'space'}; LAT = latin(1+st['sq']/2)
    for ch in chars:
        n = f'u{ord(ch):04X}'
        if '가' <= ch <= '힣':
            s, w = syllable(ch, st); g = draw(s, w, st); g = affinity.affine_transform(g, [1, 0, 0, -1, 38 if st['frame'] != 'free' else 22, 775]); a = 935
            if st['frame'] == 'free': g = affinity.scale(g, 1, 1.0, origin=(0, 700)); a = 905
        elif ch in LAT:
            g = draw(LAT[ch], st['w']*(.98 if ch.isdigit() or ch.isupper() else .94), st, True); b = g.bounds; side = 52 if ch not in 'vwyxAVTY7' else 24; g = affinity.translate(g, side-b[0], 0); a = round(b[2]-b[0]+2*side)
        else: continue
        gl[n] = glyph(g); adv[n] = a; cmap[ord(ch)] = n
    order = list(gl); fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(gl)
    fb.setupHorizontalMetrics({n: (adv[n], getattr(gl[n], 'xMin', 0) or 0) for n in order}); desc = 290 if st['frame'] == 'free' else 220
    fb.setupHorizontalHeader(ascent=880, descent=-desc); fb.setupNameTable({'familyName': f'Easymate {name} Draft', 'styleName': 'Bold', 'fullName': f'Easymate {name} Draft', 'psName': f'Easymate{name}Draft', 'version': 'Version 0.1'})
    fb.setupOS2(sTypoAscender=880, sTypoDescender=-desc, sTypoLineGap=0, usWinAscent=900, usWinDescent=desc, usWeightClass=700); fb.setupPost(); fb.font.flavor = 'woff2'; f = pathlib.Path(out)/f'easymate-{name.lower()}.woff2'; fb.save(f); print(f, len(order), f.stat().st_size//1024, 'KB')

if __name__ == '__main__':
    out = sys.argv[1]; pathlib.Path(out).mkdir(parents=True, exist_ok=True); ks = [bytes([a, b]).decode('euc-kr') for a in range(0xb0, 0xc9) for b in range(0xa1, 0xff)]
    text = ks if 'all' in sys.argv else sorted(set(''.join(open('/tmp/fw/text.txt').read().split())))
    for n in STYLE: build(n, sorted(set(text) | set(latin())), out)

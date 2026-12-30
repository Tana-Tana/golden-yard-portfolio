"""Adds the Vietnamese letters Fredoka does not have, as a separate small variable font (lib/fredoka-vi.woff2).
Letters are Fredoka's own; acute, grave, tilde and circumflex are Fredoka's too; breve, horn, hook, dot and the bar of d are drawn here
as round-ended strokes at the light (300) and bold (700) ends, so every weight in between follows."""
import math, sys, unicodedata
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
SRC, OUT = sys.argv[1:3]; font = TTFont(SRC, lazy=False); [font[t] for t in font.keys() if t != 'GlyphOrder']; cmap = font.getBestCmap(); W = (300, 700); inst = [instantiateVariableFont(TTFont(SRC), {'wght': w}) for w in W]
def shape(name, k):
    g = inst[k]['glyf']; c, ends, fl = g[name].getCoordinates(g); return [(list(c)[a:b + 1], list(fl)[a:b + 1]) for a, b in zip([0] + [e + 1 for e in ends[:-1]], ends)]
def box(s): xs = [p[0] for c, _ in s for p in c]; ys = [p[1] for c, _ in s for p in c]; return min(xs), min(ys), max(xs), max(ys)
def move(s, dx, dy, k=1, ky=None):
    x0, y0, x1, y1 = box(s); cx = (x0 + x1) / 2; ky = ky or k; return [([((x - cx) * k + dx, (y - y0) * ky + dy) for x, y in c], f) for c, f in s]  # centred on dx, standing on dy
def stroke(line, t):
    L, R, n = [], [], len(line)
    for i, (x, y) in enumerate(line):
        a, b = line[max(0, i - 1)], line[min(n - 1, i + 1)]; d = math.hypot(b[0] - a[0], b[1] - a[1]); nx, ny = -(b[1] - a[1]) / d, (b[0] - a[0]) / d; L.append((x + nx * t / 2, y + ny * t / 2)); R.append((x - nx * t / 2, y - ny * t / 2))
    def cap(p, a0): return [(p[0] + math.cos(a0 - i / 9 * math.pi) * t / 2, p[1] + math.sin(a0 - i / 9 * math.pi) * t / 2) for i in range(1, 9)]
    ang = lambda p, q: math.atan2(q[1] - p[1], q[0] - p[0]); e = ang(line[-2], line[-1]); s = ang(line[0], line[1])
    P = L + cap(line[-1], e + math.pi / 2) + R[::-1] + cap(line[0], s - math.pi / 2)
    if sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))) > 0: P = P[::-1]
    return [(P, [1] * len(P))]
arc = lambda cx, cy, rx, ry, a, b, n=15: [(cx + rx * math.cos(math.radians(a + (b - a) * i / n)), cy + ry * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
quad = lambda p, q, r, n=12: [((1 - t) ** 2 * p[0] + 2 * t * (1 - t) * q[0] + t * t * r[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * q[1] + t * t * r[1]) for t in (i / n for i in range(n + 1))]
pick = lambda k, a, b: (a, b)[k]
CIRC = [c.glyphName for c in font['glyf']['acircumflex'].components][1]
def mark(m, k):
    if m in 'agt^': return shape({'a': 'acutecomb', 'g': 'gravecomb', 't': 'tildecomb', '^': CIRC}[m], k)
    if m == 'u': return stroke(arc(0, 0, pick(k, 98, 128), pick(k, 72, 82), 196, 344), pick(k, 52, 112))
    if m == 'h': r = pick(k, 42, 50); a = arc(0, 0, r, r, 160, -52, 13); return stroke(a + quad(a[-1], (pick(k, 0, -2), -r - 14), (pick(k, -2, -4), -r - pick(k, 42, 44)), 5)[1:], pick(k, 48, 92))
    if m == '.': r = pick(k, 41, 84); P = [(r * math.cos(-a * math.pi / 14), r * math.sin(-a * math.pi / 14)) for a in range(28)]; return [(P, [1] * 28)]
def build(ch):
    d = unicodedata.normalize('NFD', ch).replace('đ', 'd').replace('Đ', 'D'); base, ms = d[0], d[1:]; out = []
    up = base.isupper(); M = {'\u0301': 'a', '\u0300': 'g', '\u0303': 't', '\u0309': 'h', '\u0306': 'u', '\u0302': '^', '\u0323': '.', '\u031b': 'horn'}; ms = [M[m] for m in ms]; tone = [m for m in ms if m in 'agth' and m != 'horn']; hat = [m for m in ms if m in 'u^']; horn = 'horn' in ms; dot = '.' in ms
    src = cmap[0x131] if base == 'i' and (tone or hat) else cmap[ord(base)]
    for k in (0, 1):
        s = shape(src, k); x0, y0, x1, y1 = box(s); adv = inst[k]['hmtx'][src][0]; cx = (x0 + x1) / 2; add = []; y = pick(k, 548, 526) + (190 if up else 0)
        if base == 'y': cx += pick(k, 0, 0)
        if horn:
            T = pick(k, 54, 104)
            if base in 'oO': hx, hy = x1 - pick(k, 62, 112), y1 - pick(k, 92, 118)
            else: hx, hy = x1 - pick(k, 29, 78), y1 - pick(k, 58, 92)
            e = pick(k, 84, 66) if base in 'oO' else pick(k, 74, 52); add += stroke(quad((hx, hy), (x1 + e, hy + pick(k, 0, 8)), (x1 + e - pick(k, 10, 6), hy + pick(k, 128, 142))), T); adv += pick(k, 62, 78) if base in 'oO' else pick(k, 62, 66)
        if hat:
            h = hat[0]; two = bool(tone); H = move(mark(h, k), cx, y, *((pick(k, .92, .84), pick(k, .86, .74)) if two else (1, 1)))
            if two:
                t = tone[0]; hb = box(H); z = pick(k, .8, .66)
                if h == '^':
                    if t == 'a': H = move(H, cx - pick(k, 22, 34), y); hb = box(H); w = box(mark('a', k)); add += move(mark('a', k), hb[2] + (w[2] - w[0]) * z / 2 - pick(k, 42, 78), y + pick(k, 98, 140), z)
                    elif t == 'g': H = move(H, cx + pick(k, 22, 34), y); hb = box(H); w = box(mark('g', k)); add += move(mark('g', k), hb[0] - (w[2] - w[0]) * z / 2 + pick(k, 42, 78), y + pick(k, 98, 140), z)
                    elif t == 'h': H = move(H, cx - pick(k, 22, 40), y); hb = box(H); add += move(mark('h', k), hb[2] + pick(k, 14, 22), y + pick(k, 88, 112), pick(k, .86, .8))
                    else: add += move(mark('t', k), cx, hb[3] + pick(k, 24, 14), pick(k, .9, .8), pick(k, .8, .62))
                else: add += move(mark(t, k), cx, (hb[1] + pick(k, 78, 128)) if t != 't' else hb[3] + pick(k, 14, 4), pick(k, .84, .7) if t != 't' else pick(k, .9, .8), None if t != 't' else pick(k, .8, .62))
            add += H
        elif tone: add += move(mark(tone[0], k), cx - (pick(k, 0, 8) if horn else 0), y, *((pick(k, 1, .92),) if horn else (1,)))
        if dot: add += move(mark('.', k), cx + (pick(k, 132, 186) if base == 'y' else 0), pick(k, -152, -226) + (pick(k, 0, 6)))
        if ch == 'đ': T = pick(k, 50, 92); add += stroke([(x1 - pick(k, 178, 262) + i * (pick(k, 178, 262) + pick(k, 34, 22)) / 4, pick(k, 572, 596)) for i in range(5)], T); adv += pick(k, 18, 34)
        if ch == 'Đ': T = pick(k, 56, 112); o = pick(k, 26, 48); s = move(s, cx + o, y0); x0 += o; add += stroke([(x0 - pick(k, 46, 30) + i * pick(k, 300, 330) / 4, (y0 + y1) / 2) for i in range(5)], T); adv += o
        out.append((s + add, adv))
    return out
VI = 'ăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ'; VI += VI.upper(); order = font.getGlyphOrder()[:]
for ch in VI:
    (a, wa), (b, wb) = build(ch); name = 'vi%04X' % ord(ch); g = Glyph(); pts = [(round(x), round(y)) for c, _ in a for x, y in c]; bold = [(round(x), round(y)) for c, _ in b for x, y in c]; fl = [f for _, fs in a for f in fs]; assert len(pts) == len(bold), ch
    g.numberOfContours = len(a); g.coordinates = GlyphCoordinates(pts); g.flags = bytearray((f & 1) for f in fl); g.flags[0] |= 0x40; e = -1; g.endPtsOfContours = []
    for c, _ in a: e += len(c); g.endPtsOfContours.append(e)
    from fontTools.ttLib.tables.ttProgram import Program
    g.program = Program(); g.program.fromBytecode(b''); order.append(name); font.setGlyphOrder(order); font['glyf'].glyphs[name] = g; font['glyf'].glyphOrder = order; g.recalcBounds(font['glyf']); font['hmtx'][name] = (round(wa), g.xMin)
    font['gvar'].variations[name] = [TupleVariation({'wght': (0, 1, 1)}, [(q[0] - p[0], q[1] - p[1]) for p, q in zip(pts, bold)] + [(0, 0), (round(wb) - round(wa), 0), (0, 0), (0, 0)])]
    for t in font['cmap'].tables:
        if t.isUnicode(): t.cmap[ord(ch)] = name
for t in ('HVAR', 'prep', 'gasp'): 
    if t in font: del font[t]
o = subset.Options(); o.layout_features = []; o.flavor = 'woff2'; o.notdef_outline = True; o.name_IDs = ['*']; s = subset.Subsetter(o); s.populate(text=VI); s.subset(font); font.flavor = 'woff2'; font.save(OUT); print(len(VI), 'letters')

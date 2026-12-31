# Xera logo concepts: a construction X + hand-built "era" letterforms (no font needed).
import math, sys, os
OUT = sys.argv[1]
NAVY, BLUE, YELLOW, WHITE = "#0B2E59", "#1F5FA8", "#F5B82E", "#FFFFFF"
W = 16  # stroke weight of "era"

def era(ink, x0=86):
    """'era' on an x-height of 60 (y 40..100), centre-line geometry, butt caps."""
    r = 22; cy = 70
    ce = x0 + 30
    ex, ey = ce + r * math.cos(math.radians(40)), cy + r * math.sin(math.radians(40))
    e = f'M{ce-r},{cy} H{ce+r} A{r},{r} 0 1 0 {ex:.1f},{ey:.1f}'
    sx = ce + 30 + 8 + W / 2          # r stem centre
    rr = f'M{sx},100 V70 A22,22 0 0 1 {sx+22},48 H{sx+28}'
    ca = sx + 28 + 8 + 30             # a bowl centre
    a = f'M{ca+r},{cy} A{r},{r} 0 1 0 {ca-r},{cy} A{r},{r} 0 1 0 {ca+r},{cy} M{ca+r},40 V100'
    width = ca + r + W / 2
    return f'<path d="{e} {rr} {a}" fill="none" stroke="{ink}" stroke-width="{W}" stroke-linecap="butt" stroke-linejoin="round"/>', width

T = 22  # horizontal thickness of an X arm (80x80 box, 45 deg)
BOX = (0, 20, 80, 100)
def arm(d):  # d = +1 for "\", -1 for "/"
    if d > 0: return f"0,20 {T},20 80,100 {80-T},100"
    return f"{80-T},20 80,20 {T},100 0,100"

def x_hazard(fg, uid):
    """Two solid beams; the '\\' beam is yellow-and-navy hazard tape."""
    stripes = "".join(f'<rect x="{-120+i*17}" y="-20" width="7" height="160" fill="{NAVY}" transform="rotate(45 40 60)"/>' for i in range(16))
    return (f'<clipPath id="h{uid}"><polygon points="{arm(1)}"/></clipPath>'
            f'<polygon points="{arm(-1)}" fill="{fg}"/>'
            f'<polygon points="{arm(1)}" fill="{YELLOW}"/>'
            f'<g clip-path="url(#h{uid})">{stripes}</g>')

def truss(color):
    L = 130; h = 9; out = [f'<line x1="{-L/2}" y1="{-h}" x2="{L/2}" y2="{-h}" stroke="{color}" stroke-width="5"/>',
                           f'<line x1="{-L/2}" y1="{h}" x2="{L/2}" y2="{h}" stroke="{color}" stroke-width="5"/>']
    pts = []; x = -L / 2; up = True
    while x <= L / 2:
        pts.append(f"{x:.1f},{-h if up else h}"); x += 12; up = not up
    out.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="{color}" stroke-width="3.2" stroke-linejoin="round"/>')
    return "".join(out)

def x_girder(fg, uid):
    """Two crane-boom lattice girders crossing."""
    return (f'<clipPath id="g{uid}"><rect x="0" y="20" width="80" height="80"/></clipPath><g clip-path="url(#g{uid})">'
            f'<g transform="translate(40 60) rotate(-45)">{truss(fg)}</g>'
            f'<g transform="translate(40 60) rotate(45)">{truss(YELLOW)}</g></g>')

def x_blocks(fg, uid):
    """An X stacked from building blocks; the keystone in the middle is yellow."""
    cells = [(0,0),(4,0),(1,1),(3,1),(2,2),(1,3),(3,3),(0,4),(4,4)]
    return "".join(f'<rect x="{c*16+1}" y="{20+r*16+1}" width="14" height="14" rx="2.5" fill="{YELLOW if (c,r)==(2,2) else fg}"/>' for c, r in cells)

CONCEPTS = {"hazard": x_hazard, "girder": x_girder, "blocks": x_blocks}

def lockup(name, dark=False):
    fg = WHITE if dark else NAVY
    word, w = era(fg)
    body = CONCEPTS[name](BLUE if not dark and name == "girder" else fg, name + ("d" if dark else "l"))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 14 {w+8:.0f} 92">{body}{word}</svg>'

def icon(name):
    body = CONCEPTS[name](WHITE, name + "i")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="{NAVY}"/>'
            f'<g transform="translate(20 -0) translate(0 0)"><g transform="translate(0 0)">{body}</g></g></svg>').replace(
            '<g transform="translate(20 -0) translate(0 0)">', '<g transform="translate(20 0)">')

os.makedirs(OUT, exist_ok=True)
for n in CONCEPTS:
    open(f"{OUT}/xera-{n}.svg", "w").write(lockup(n))
    open(f"{OUT}/xera-{n}-dark.svg", "w").write(lockup(n, True))
    open(f"{OUT}/xera-{n}-icon.svg", "w").write(icon(n))

labels = {"hazard": "1 · Hazard-tape beams", "girder": "2 · Crane girders", "blocks": "3 · Building blocks"}
rows = "".join(f'''<section><h2>{labels[n]}</h2><div class=row>
  <div class=tile><img src="xera-{n}.svg" style="height:84px"></div>
  <div class="tile dark"><img src="xera-{n}-dark.svg" style="height:84px"></div>
  <div class=tile><img src="xera-{n}-icon.svg" style="height:96px"><img src="xera-{n}-icon.svg" style="height:48px"><img src="xera-{n}-icon.svg" style="height:24px"></div>
  <div class=tile><img src="xera-{n}.svg" style="height:26px"></div></div></section>''' for n in CONCEPTS)
open(f"{OUT}/index.html", "w").write(f'''<!doctype html><meta charset=utf-8><title>Xera logo concepts</title><style>
body{{font:14px system-ui,sans-serif;margin:16px;color:{NAVY}}} h2{{font-size:15px;margin:14px 0 6px}}
.row{{display:grid;grid-template-columns:1.3fr 1.3fr 1fr .8fr;gap:8px}} .tile{{display:flex;align-items:center;justify-content:center;gap:14px;height:130px;border:1px solid #E3E9F0;border-radius:12px}}
.dark{{background:{NAVY};border-color:{NAVY}}}</style>{rows}''')
print("ok")

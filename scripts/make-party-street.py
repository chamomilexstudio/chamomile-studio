"""Writes assets/images/web/party-street.svg: the dusk street behind the party-scene dancer.
Static backdrop in one group; every part that moves is its own top-level group,
so index.html can place it with <use> and home-party-lite.css can animate it."""
import math, random, sys

PLUM, NIGHT, CREAM = "#5A3D78", "#2A1838", "#FFF6FA"
PINK, LAV, BLUE, MINT, BUTTER, PEACH = "#FFB3D1", "#CDB8FF", "#A9DDFF", "#B9F3DA", "#FFF0A6", "#FFC9B0"
SERIF = "'EB Garamond', Georgia, serif"
CJK = "'Shippori Mincho', 'Hiragino Mincho ProN', 'Songti SC', 'Noto Serif CJK SC', serif"

def pines(x0, x1, base, seed):
    rnd = random.Random(seed)
    pts, x = [f"M{x0} {base}"], x0
    while x < x1:
        w = rnd.uniform(26, 44); h = rnd.uniform(46, 88)
        pts.append(f"L{x + w * .5:.0f} {base - h:.0f}L{x + w:.0f} {base}")
        x += w * rnd.uniform(.55, .8)
    pts.append(f"L{x1} {base}V760H{x0}Z")
    return "".join(pts)

def lantern(cx, top, colour, label, size):
    """A paper lantern hanging from the string: cap, ribbed body, base, tassel, character."""
    cy, rx, ry = top + 58, 34, 44
    ribs = "".join(f'<path d="M{cx + k * 12} {cy - ry + 6}Q{cx + k * 18} {cy} {cx + k * 12} {cy + ry - 6}"/>' for k in (-2, -1, 1, 2))
    text = "".join(f'<text x="{cx}" y="{cy + (i - (len(label) - 1) / 2) * size * 1.05 + size * .36:.0f}">{ch}</text>' for i, ch in enumerate(label))
    return (f'<line x1="{cx}" y1="{top - 12}" x2="{cx}" y2="{top + 6}"/>'
            f'<rect x="{cx - 16}" y="{top + 6}" width="32" height="10" rx="2" fill="{PLUM}"/>'
            f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{colour}"/>'
            f'<g fill="none" stroke-width="1.2" opacity=".55">{ribs}</g>'
            f'<rect x="{cx - 16}" y="{cy + ry - 2}" width="32" height="10" rx="2" fill="{PLUM}"/>'
            f'<path d="M{cx} {cy + ry + 8}v22" stroke-width="2"/>'
            f'<g fill="{PLUM}" stroke="none" font-family="{CJK}" font-size="{size}" text-anchor="middle">{text}</g>')

LANTERNS = [(690, PINK, "宵", 30), (820, PEACH, "晚风", 22), (950, MINT, "星", 30)]

def window(x, y, w, h, panes=2):
    bars = "".join(f'<line x1="{x + w * k / panes:.0f}" y1="{y}" x2="{x + w * k / panes:.0f}" y2="{y + h}"/>' for k in range(1, panes))
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{BUTTER}" fill-opacity=".45"/>{bars}'

# Windows that glow on the last phrase: (x, y, w, h). The first is the shop window Nathalie's first step lights.
SHOP_WINDOW = (80, 470, 250, 200)
WINDOWS = [SHOP_WINDOW, (140, 228, 80, 62), (320, 228, 80, 62), (1150, 470, 210, 200), (1380, 228, 80, 62)]

out = []
w = out.append
w('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">')
w(f'''<!-- The party scene's dusk street, after Eilene's idea (Dec 2026): a little street where the shops
     wake up while Nathalie dances. Made by scripts/make-party-street.py; change it there and run it again, or edit here by hand.
     "sky" and "backdrop" never move; "sky-dream" darkens the sky for the hypnotic phrase. Every other top-level group has an id that index.html places with <use>
     and home-party-lite.css animates by phrase. Coordinates: 1600 x 900, street level at y 760.
     Palette: the pastel library, with plum ink {PLUM} and night plum {NIGHT}. -->''')
w(f'''<defs>
  <linearGradient id="sky-grad" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#A3A8D8"/><stop offset=".4" stop-color="{LAV}"/><stop offset=".55" stop-color="{PINK}"/>
    <stop offset=".68" stop-color="{PEACH}"/><stop offset=".78" stop-color="{BUTTER}"/>
  </linearGradient>
  <radialGradient id="lamp-glow"><stop offset="0" stop-color="#FFD98A" stop-opacity=".9"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>
  <linearGradient id="sky-dream" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#6E4F9E"/><stop offset=".55" stop-color="#B58BD8"/><stop offset=".8" stop-color="{PINK}"/>
  </linearGradient>
  <linearGradient id="street" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="{PLUM}"/><stop offset="1" stop-color="{NIGHT}"/>
  </linearGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="{BUTTER}" stop-opacity=".95"/><stop offset=".45" stop-color="{BUTTER}" stop-opacity=".45"/><stop offset="1" stop-color="{BUTTER}" stop-opacity="0"/></radialGradient>
  <radialGradient id="lamp"><stop offset="0" stop-color="#FF9A6B"/><stop offset="1" stop-color="#FF9A6B" stop-opacity="0"/></radialGradient>
  <clipPath id="tea-window"><rect x="1150" y="470" width="210" height="200"/></clipPath>
</defs>''')

# ---------------- backdrop ----------------
w('<rect id="sky" width="1600" height="900" fill="url(#sky-grad)"/>')
w(f'<g id="backdrop" stroke="{PLUM}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">')
w('  <!-- After a photograph of the court I grew up on, at dusk: pink streaks across the sky,')
w('       a thin crescent moon, two-storey houses with their first lights on, a street lamp and a bare tree. -->')
streaks = [(-40, 470, 1700, 430, 7, .45), (200, 505, 1650, 480, 5, .5), (80, 535, 1500, 520, 4, .35), (-100, 440, 1200, 400, 3, .3)]
w('  <g fill="none" stroke="#FF8FB1" stroke-linecap="round">' + "".join(
    f'<path d="M{x0} {y0}Q800 {(y0 + y1) / 2 - 20:.0f} {x1} {y1}" stroke-width="{sw}" stroke-opacity="{op}"/>' for x0, y0, x1, y1, sw, op in streaks) + '</g>')
w(f'  <path d="M612 38a16 16 0 1 0 14 24a13 13 0 1 1-14-24Z" fill="{CREAM}" stroke="none"/>')
# a bare tree on the right, drawn as branching strokes
rnd = random.Random(21)
branches = []
def branch(x, y, angle, length, width, depth):
    if depth == 0 or length < 6: return
    x2, y2 = x + length * math.sin(angle), y - length * math.cos(angle)
    branches.append(f'<path d="M{x:.0f} {y:.0f}L{x2:.0f} {y2:.0f}" stroke-width="{width:.1f}"/>')
    for turn in (-.42, .38):
        branch(x2, y2, angle + turn + rnd.uniform(-.15, .15), length * rnd.uniform(.66, .78), width * .68, depth - 1)
branch(1082, 705, .06, 120, 11, 8)
w(f'  <g stroke="{PLUM}" stroke-linecap="round" opacity=".85">' + "".join(branches) + '</g>')
w(f'  <!-- A low, pale sun behind the Polissia pines -->')
w(f'  <circle cx="800" cy="575" r="70" fill="{CREAM}" fill-opacity=".75" stroke="none"/>')
w(f'  <path d="{pines(380, 1220, 610, 7)}" fill="{PLUM}" fill-opacity=".55" stroke="none"/>')
w(f'  <path d="{pines(420, 1180, 640, 3)}" fill="{PLUM}" stroke="none"/>')
# the court's houses in the middle distance, in front of the pines, a few windows lit
w('  <!-- The court in the middle distance -->')
# kept to two houses either side of the dancer, so she and the lantern-eye have the middle
for hx, hw, hh, lit in [(530, 120, 62, (0,)), (945, 140, 76, (2,))]:
    base = 700
    w(f'  <path d="M{hx} {base}V{base - hh}L{hx + hw / 2:.0f} {base - hh - 34}L{hx + hw} {base - hh}V{base}Z" fill="#7A5F9E" stroke="none"/>')
    for k in lit:
        wx = hx + 18 + k * (hw - 44) / 2
        w(f'  <rect x="{wx:.0f}" y="{base - hh + 16}" width="14" height="18" fill="{BUTTER}" stroke="none"/>')
w(f'  <rect x="500" y="700" width="610" height="60" fill="#5F4880" stroke="none"/>')
# a street lamp at the kerb
w(f'  <circle cx="1052" cy="612" r="60" fill="url(#lamp-glow)" stroke="none"/>')
w(f'  <path d="M1052 760V618" stroke="{NIGHT}" stroke-width="5"/>')
w(f'  <path d="M1040 618h24l-4-16h-16Z" fill="#FFE7A8" stroke="{NIGHT}" stroke-width="2.5"/>')
# street and kerb
w(f'  <rect y="760" width="1600" height="140" fill="url(#street)" stroke="none"/>')
w(f'  <path d="M0 760H1600" stroke="{CREAM}" stroke-width="4"/>')
w(f'  <g stroke="{LAV}" stroke-opacity=".35" stroke-width="3">'
  + "".join(f'<path d="M{x} {y}h{l}"/>' for x, y, l in [(120, 800, 90), (560, 820, 140), (980, 805, 110), (1320, 840, 160), (300, 860, 120), (760, 870, 90)])
  + '</g>')
# left shop: Ромашка
w('  <!-- Left: the chamomile shop. Upper floor, eaves, shop window with a card, door. -->')
w(f'  <rect x="80" y="200" width="380" height="130" fill="{CREAM}"/>')
w(f'  <path d="M50 212H490L440 150H100Z" fill="#7B5A9E"/>')
w(f'  <rect x="40" y="380" width="460" height="380" fill="{CREAM}"/>')
w(f'  <path d="M10 392H530L480 318H60Z" fill="#7B5A9E"/>')
w(f'  <path d="M10 392H530" stroke-width="5"/>')
for (x, y, ww, hh) in WINDOWS[:3]:
    w('  ' + window(x, y, ww, hh, 3 if ww > 200 else 2))
w(f'  <rect x="96" y="486" width="150" height="40" rx="3" fill="{CREAM}" transform="rotate(-3 171 506)"/>')
w(f'  <text x="171" y="513" font-family="{SERIF}" font-size="20" text-anchor="middle" fill="{PLUM}" stroke="none" transform="rotate(-3 171 506)">Трав’яний чай</text>')
w(f'  <rect x="368" y="470" width="96" height="290" fill="#E9DDF6"/>')
w(f'  <circle cx="448" cy="620" r="5" fill="{PLUM}" stroke="none"/>')
w(f'  <!-- the sign bracket; the sign itself swings (#sign) -->')
w(f'  <path d="M460 222H600M590 222V230"/>')
# right shop: tea house
w('  <!-- Right: the tea house. Round upper window (the mandala, placed by index.html), icon window,')
w('       kettle window, door with a two-panel curtain: 花 flower, 茶 tea. -->')
w(f'  <rect x="1140" y="200" width="380" height="130" fill="{CREAM}"/>')
w(f'  <path d="M1110 212H1550L1500 150H1160Z" fill="#7B5A9E"/>')
w(f'  <rect x="1100" y="380" width="460" height="380" fill="{CREAM}"/>')
w(f'  <path d="M1070 392H1590L1540 318H1120Z" fill="#7B5A9E"/>')
w(f'  <path d="M1070 392H1590" stroke-width="5"/>')
w(f'  <circle cx="1240" cy="265" r="54" fill="{NIGHT}"/>')
for (x, y, ww, hh) in WINDOWS[3:]:
    w('  ' + window(x, y, ww, hh, 3 if ww > 200 else 2))
w('  <!-- An icon with its oil lamp, glimpsed upstairs -->')
w(f'  <rect x="1404" y="236" width="32" height="40" rx="3" fill="#E8B866"/>')
w(f'  <path d="M1420 246a6 6 0 1 0 .1 0M1410 270q10-9 20 0" fill="none" stroke-width="2"/>')
w(f'  <circle cx="1420" cy="283" r="14" fill="url(#lamp)" stroke="none"/>')
w(f'  <circle cx="1420" cy="283" r="3.5" fill="#E2574C" stroke="none"/>')
w(f'  <!-- Carpathian-style woven cloth under the tea tin, the tin, and the kettle -->')
w(f'  <rect x="1172" y="640" width="90" height="12" fill="{PINK}"/>')
w(f'  <path d="M1172 646h90" stroke="{MINT}" stroke-width="3" stroke-dasharray="6 6"/>')
w(f'  <rect x="1190" y="602" width="34" height="38" rx="3" fill="{LAV}"/>')
w(f'  <text x="1207" y="626" font-family="{CJK}" font-size="16" text-anchor="middle" fill="{PLUM}" stroke="none">茶</text>')
w(f'  <path d="M1270 640h66q0-44-33-44t-33 44ZM1336 618l20-14M1290 596q13-12 26 0" fill="{PEACH}"/>')
w(f'  <rect x="1392" y="470" width="128" height="290" fill="#E9DDF6"/>')
w(f'  <path d="M1392 470h62v86h-62ZM1458 470h62v86h-62Z" fill="{LAV}"/>')
w(f'  <g font-family="{CJK}" font-size="34" text-anchor="middle" fill="{PLUM}" stroke="none"><text x="1423" y="526">花</text><text x="1489" y="526">茶</text></g>')
# car on the left of the street
w('  <!-- A parked car -->')
w(f'  <path d="M70 760V712q0-20 22-22H150L205 640H330L372 690H430q22 2 22 22V760Z" fill="{BLUE}"/>')
w(f'  <path d="M150 690L205 640H330L372 690Z" fill="{CREAM}" fill-opacity=".6"/>')
w(f'  <path d="M262 640V690"/>')
w(f'  <g fill="{NIGHT}"><circle cx="150" cy="760" r="28"/><circle cx="372" cy="760" r="28"/></g>')
w(f'  <g fill="{CREAM}" stroke="none"><circle cx="150" cy="760" r="10"/><circle cx="372" cy="760" r="10"/></g>')
# lantern string
w('  <!-- The lantern string across the street -->')
w(f'  <path d="M540 100Q820 150 1100 100" fill="none" stroke-width="2.5"/>')
w('</g>')

# ---------------- animated parts ----------------
w('\n<!-- Phrase 1: the Ромашка sign swings once. Pivot: (515, 222), under the upper eave. -->')
w(f'<g id="sign" stroke="{PLUM}" stroke-width="3" stroke-linejoin="round">'
  f'<path d="M455 222V238M575 222V238" stroke-width="2"/>'
  f'<rect x="420" y="238" width="190" height="62" rx="6" fill="{CREAM}"/>'
  f'<rect x="428" y="246" width="174" height="46" rx="3" fill="none" stroke="{PINK}" stroke-width="2"/>'
  f'<text x="515" y="279" font-family="{SERIF}" font-size="30" font-style="italic" text-anchor="middle" fill="{PLUM}" stroke="none">Ромашка</text>'
  f'</g>')

w('\n<!-- Lanterns. #lantern-N-light is a halo placed behind each one; it fades in on its beat. -->')
for i, (cx, col, label, size) in enumerate(LANTERNS, 1):
    top = 100 + int(25 * (1 - ((cx - 820) / 280) ** 2)) + 12  # hang from the string's sag
    w(f'<g id="lantern-{i}" stroke="{PLUM}" stroke-width="2">{lantern(cx, top, col, label, size)}</g>')
    w(f'<g id="lantern-{i}-light"><circle cx="{cx}" cy="{top + 58}" r="110" fill="url(#glow)"/></g>')

w('\n<!-- Phrase 1: the first window catches the light. Last phrase: every window glows. -->')
x, y, ww, hh = SHOP_WINDOW
w(f'<g id="glow-first"><rect x="{x}" y="{y}" width="{ww}" height="{hh}" fill="{BUTTER}"/><circle cx="{x + ww / 2}" cy="{y + hh / 2}" r="190" fill="url(#glow)"/></g>')
w('<g id="glow-all">' + "".join(f'<rect x="{x}" y="{y}" width="{ww}" height="{hh}" fill="{BUTTER}"/>' for x, y, ww, hh in WINDOWS)
  + '<circle cx="1240" cy="265" r="54" fill="url(#glow)"/></g>')

w('\n<!-- Phrase 2: a curl of steam from the kettle that briefly makes a face -->')
w(f'<g id="steam" fill="none" stroke="{LAV}" stroke-width="6" stroke-linecap="round">'
  f'<path d="M1356 600q-14-22 6-40t-4-44q-18-22 4-44"/>'
  f'<text x="1362" y="440" font-family="system-ui, sans-serif" font-size="26" text-anchor="middle" fill="{PLUM}" stroke="{CREAM}" stroke-width="5" paint-order="stroke">(˶ᵔ ᵕ ᵔ˶)</text></g>')

w('\n<!-- The hypnotic parts, from the pastel overlay library (fx.c and fx2.c), drawn here for the street. -->')
# From the start: warm lamplight through the tea-house window's paper, as rays (36 rays, fx.c effect 0)
cx, cy = 1255, 590
rays = []
for k in range(36):
    a0, a1 = math.radians(k * 10 - 2.5), math.radians(k * 10 + 2.5)
    col = [BUTTER, PEACH][k % 2]
    rays.append(f'<path d="M{cx} {cy}L{cx + 400 * math.sin(a0):.0f} {cy - 400 * math.cos(a0):.0f}L{cx + 400 * math.sin(a1):.0f} {cy - 400 * math.cos(a1):.0f}Z" fill="{col}"/>')
w(f'<g id="tea-sunburst"><g clip-path="url(#tea-window)" opacity=".55">{"".join(rays)}</g></g>')

# A rain puddle in the road (the street is still wet). It reflects the dusk sky from the start,
# the lanterns once they are lit, and in the dream turn the paving stones in it turn into the checker
# tunnel (fx.c effect 1, 24 sectors), as if the street were looking back. Three groups, layered.
px, py = 1150, 830
rnd = random.Random(8)
edge = []
for n in range(48):
    t = 2 * math.pi * n / 48
    wob = 1 + .035 * math.sin(2 * t + .7) + .025 * math.sin(5 * t + 2.1) + rnd.uniform(-.008, .008)
    edge.append((px + 190 * wob * math.cos(t), py + 40 * wob * math.sin(t)))
puddle_d = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in edge) + "Z"
s_defs = f'<clipPath id="puddle-clip"><path d="{puddle_d}"/></clipPath>'
w(f'<defs><linearGradient id="puddle-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{PEACH}"/><stop offset=".5" stop-color="{PINK}"/><stop offset="1" stop-color="{LAV}"/></linearGradient>{s_defs}</defs>')
w(f'<g id="puddle"><path d="{puddle_d}" fill="url(#puddle-sky)" fill-opacity=".5"/>'
  f'<path d="{puddle_d}" fill="none" stroke="{CREAM}" stroke-opacity=".55" stroke-width="2"/>'
  f'<path d="M{px - 120} {py - 18}h90M{px + 30} {py - 24}h60" stroke="{CREAM}" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/></g>')
# soft, blurred reflections of the three lanterns
glows = "".join(f'<radialGradient id="reflect-{n}"><stop offset="0" stop-color="{col}" stop-opacity=".85"/><stop offset="1" stop-color="{col}" stop-opacity="0"/></radialGradient>' for n, col in (("pink", PINK), ("peach", PEACH), ("mint", MINT)))
lights = "".join(f'<ellipse cx="{px + dx}" cy="{py + 4}" rx="26" ry="34" fill="url(#reflect-{n})"/>' for dx, n in ((-110, "pink"), (0, "peach"), (110, "mint")))
w(f'<g id="puddle-lights"><defs>{glows}</defs><g clip-path="url(#puddle-clip)">{lights}</g></g>')
tiles = []
for ring in range(9):
    r0, r1 = 8 + ring * ring * 3.2, 8 + (ring + 1) ** 2 * 3.2
    for k in range(24):
        if (k + ring) % 2: continue
        a0, a1 = math.radians(k * 15), math.radians(k * 15 + 15)
        pts = [(r0, a0), (r1, a0), (r1, a1), (r0, a1)]
        d = "M" + "L".join(f"{px + r * math.cos(a):.1f} {py + r * math.sin(a) * .22:.1f}" for r, a in pts) + "Z"
        tiles.append(f'<path d="{d}"/>')
w(f'<g id="puddle-tiles"><g clip-path="url(#puddle-clip)" fill="{PLUM}" fill-opacity=".55">{"".join(tiles)}</g></g>')

# Phrase 3: the hypnotic turn. A two-arm spiral (fx.c effect 2) centred on the middle lantern,
# and the lantern opening like an eye (fx2.c effect 0).
ex, ey = 820, 195
arm = []
for n in range(0, 181):
    t = n / 180 * 4 * math.pi
    r = 6 + t * 46
    arm.append(f"{ex + r * math.cos(t):.1f} {ey + r * math.sin(t):.1f}")
arm_d = "M" + "L".join(arm)
w(f'<g id="spiral" fill="none" stroke-width="34" stroke-linecap="round">'
  f'<path d="{arm_d}" stroke="{PINK}"/>'
  f'<path d="{arm_d}" stroke="{LAV}" transform="rotate(180 {ex} {ey})"/></g>')
lashes = "".join(f'<path d="M{ex + 30 * math.cos(math.radians(a)):.1f} {ey - 13 * math.sin(math.radians(a)):.1f}l{7 * math.cos(math.radians(a)):.1f} {-9 * math.sin(math.radians(a)) - 2:.1f}"/>' for a in (25, 55, 90, 125, 155))
w(f'<g id="eye" stroke="{PLUM}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'
  f'<path d="M{ex - 32} {ey}Q{ex} {ey - 30} {ex + 32} {ey}Q{ex} {ey + 30} {ex - 32} {ey}Z" fill="{CREAM}"/>'
  f'<circle cx="{ex}" cy="{ey}" r="12" fill="{LAV}"/>'
  f'<path d="M{ex} {ey}m0-7a7 7 0 1 1-7 7" fill="none" stroke="{PINK}" stroke-width="2.5"/>'
  f'<circle cx="{ex}" cy="{ey}" r="3.5" fill="{PLUM}" stroke="none"/>{lashes}</g>')
w('<rect id="sky-dream" width="1600" height="760" fill="url(#sky-dream)"/>')
w('\n<!-- Last phrase: stars come out (星), and one chamomile petal skates along the kerb -->')
rnd = random.Random(2)
def star(x, y, r):
    q = r * .25
    return f'<path transform="translate({x:.0f} {y:.0f})" d="M0 {-r}Q{q} {-q} {r} 0Q{q} {q} 0 {r}Q{-q} {q} {-r} 0Q{-q} {-q} 0 {-r}Z"/>'
w(f'<g id="stars" fill="{CREAM}">' + "".join(star(rnd.uniform(40, 1560), rnd.uniform(20, 140), rnd.uniform(4, 9)) for _ in range(16)) + '</g>')
w(f'<g id="petal"><path d="M60 748q14-12 30 0q-16 10-30 0Z" fill="{CREAM}" stroke="{PLUM}" stroke-width="1.5"/></g>')
w('</svg>')
open(sys.argv[1], "w").write("\n".join(out) + "\n")

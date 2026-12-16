#!/usr/bin/env python3
"""Draw the animated SVGs used in README.md (GitHub shows SVG animations, but runs no JavaScript).

Run from the site folder:   python3 tools/make_readme_svgs.py
Writes assets/readme/banner.svg and assets/readme/footer.svg. Same idea as the website's background:
a loss landscape (dot grid) with optimisers rolling downhill, plus a training-loss curve.
Change the text below and re-run to update them.
"""
import math, random
from pathlib import Path

NAME = "Satyam Suman"
FOCUS = "AI · Quant · Competitive Programming"
SUB = "B.Tech, Artificial Intelligence · IIT Gandhinagar · 2025–2029"

BG, LINE, INK, DIM, ACC, AMB = "#0E1113", "#232A2F", "#E4E8EB", "#8B959C", "#4FD1C5", "#F2B33D"
SANS = "Inter, 'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif"
MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
OUT = Path(__file__).resolve().parent.parent / "assets" / "readme"
random.seed(7)


def banner():
    W, H = 1000, 280
    wells = [(640, 90, 1.0, 95), (860, 200, 1.2, 110), (760, 250, 0.7, 70), (930, 60, 0.8, 80), (520, 220, 0.6, 85)]

    def field(x, y):
        f = gx = gy = 0.0
        for cx, cy, d, s in wells:
            g = -d * math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s))
            f += g; gx += -g * (x - cx) / (s * s); gy += -g * (y - cy) / (s * s)
        return f, gx, gy

    dots = []
    for y in range(10, H, 20):
        for x in range(10, W, 20):
            v = min(1.0, -field(x, y)[0])
            a = 0.05 + v ** 1.4 * 0.5
            r = 0.9 + v * 1.4
            dots.append(f'<rect x="{x - r / 2:.1f}" y="{y - r / 2:.1f}" width="{r:.1f}" height="{r:.1f}" fill="{ACC}" fill-opacity="{a:.2f}"/>')

    trails = []
    n = 9
    for i in range(n):
        x, y = random.uniform(430, 990), random.uniform(10, 270)
        vx = vy = 0.0
        pts = [(x, y)]
        for _ in range(400):
            _, gx, gy = field(x, y)
            vx = 0.9 * vx - 260 * gx + random.uniform(-0.15, 0.15)
            vy = 0.9 * vy - 260 * gy + random.uniform(-0.15, 0.15)
            sp = math.hypot(vx, vy)
            if sp > 3: vx, vy = vx * 3 / sp, vy * 3 / sp
            x += vx; y += vy
            pts.append((x, y))
            if len(pts) > 60 and sp < 0.15: break
        d = "M" + " L".join(f"{px:.1f} {py:.1f}" for px, py in pts[::2])
        dur, delay = 7 + (i % 3), -(i * 7.0 / n)
        trails.append(
            f'<path d="{d}" pathLength="1" class="tr" style="animation-duration:{dur}s;animation-delay:{delay:.2f}s"/>'
            f'<circle r="3" fill="{AMB}" class="hd" style="animation-duration:{dur}s;animation-delay:{delay:.2f}s">'
            f'<animateMotion dur="{dur}s" begin="{delay:.2f}s" repeatCount="indefinite" path="{d}" '
            f'keyPoints="0;1;1" keyTimes="0;0.7;1" calcMode="linear"/></circle>')

    chars = len(FOCUS)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t">
<title id="t">{NAME}: {FOCUS}. {SUB}.</title>
<style>
  .tr {{ fill: none; stroke: {ACC}; stroke-width: 1.6; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1;
        animation: draw linear infinite; }}
  .hd {{ animation: head linear infinite; }}
  @keyframes draw {{ 0% {{ stroke-dashoffset: 1; opacity: 0; }} 8% {{ opacity: .8; }} 70% {{ stroke-dashoffset: 0; opacity: .8; }} 100% {{ stroke-dashoffset: 0; opacity: 0; }} }}
  @keyframes head {{ 0% {{ opacity: 0; }} 8% {{ opacity: 1; }} 80% {{ opacity: 1; }} 100% {{ opacity: 0; }} }}
  .name {{ font: 800 58px {MONO}; fill: #fff; letter-spacing: -2px; animation: rise .9s cubic-bezier(.2,.75,.2,1) both; }}
  .focus {{ font: 600 19px {MONO}; fill: {ACC}; }}
  .sub {{ font: 400 15px {MONO}; fill: {DIM}; animation: rise .9s .5s cubic-bezier(.2,.75,.2,1) both; }}
  @keyframes rise {{ from {{ opacity: 0; transform: translateY(14px); }} to {{ opacity: 1; transform: none; }} }}
  #typing {{ transform-box: fill-box; transform-origin: 0 0; animation: type 2.6s .4s steps({chars}) both; }}
  @keyframes type {{ from {{ transform: scaleX(0); }} to {{ transform: scaleX(1); }} }}
  .caret {{ fill: {ACC}; animation: blink 1.1s steps(1) infinite, slide 2.6s .4s steps({chars}) both; }}
  @keyframes blink {{ 50% {{ opacity: 0; }} }}
  @keyframes slide {{ from {{ transform: translateX(0); }} to {{ transform: translateX({chars * 11.45 + 6:.0f}px); }} }}
  @media (prefers-reduced-motion: reduce) {{ * {{ animation: none !important; }} .caret {{ transform: translateX({chars * 11.45 + 6:.0f}px); }} }}
</style>
<rect width="{W}" height="{H}" rx="10" fill="{BG}"/>
<g>{"".join(dots)}</g>
<g>{"".join(trails)}</g>
<rect x="0.5" y="0.5" width="{W - 1}" height="{H - 1}" rx="10" fill="none" stroke="{LINE}"/>
<text x="48" y="118" class="name">{NAME}</text>
<defs><clipPath id="clip"><rect id="typing" x="48" y="148" height="32" width="{chars * 11.45 + 30:.0f}"/></clipPath></defs>
<text x="50" y="170" class="focus" clip-path="url(#clip)">{FOCUS}</text>
<rect x="50" y="155" width="10" height="20" class="caret"/>
<text x="50" y="212" class="sub">{SUB}</text>
</svg>
'''


def footer():
    """1% better vs 1% worse every day for a year: 1.01^365 vs 0.99^365, drawn on a log scale."""
    W, H = 1000, 356
    L, R, T, B = 92, 860, 52, 170
    lo, hi = math.log(0.02), math.log(50)
    SWEEP, LOOP = 0.6, 9  # the lines draw during the first 60% of a 9 s loop

    def X(d): return L + d / 365 * (R - L)
    def Y(v): return B - (math.log(v) - lo) / (hi - lo) * (B - T)
    def path(rate): return "M" + " L".join(f"{X(d):.1f} {Y(rate ** d):.1f}" for d in range(0, 366, 5))

    ticks = "".join(
        f'<line x1="{L}" x2="{R}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" stroke="{LINE}"{dash}/>'
        f'<text x="{L - 12}" y="{Y(v) + 4:.1f}" class="l" text-anchor="end">{lab}</text>'
        for v, lab, dash in [(0.1, "0.1", ""), (1, "1", ' stroke-dasharray="3 4" stroke-opacity="1.6"'), (10, "10", "")])

    marks, frames = [], []
    for i, d in enumerate((90, 180, 270, 365)):
        t0 = SWEEP * d / 365 * 100
        frames.append(f"@keyframes m{i} {{ 0%, {t0:.1f}% {{ opacity: 0; }} {min(t0 + 3, 99):.1f}%, 90% {{ opacity: 1; }} 100% {{ opacity: 0; }} }}")
        last = d == 365
        for rate, col, dy in ((1.01, ACC, -10), (0.99, AMB, 18)):
            v = rate ** d
            lab = f"{v:.1f}×" if rate > 1 else f"{v:.2f}×"
            x = X(d)
            marks.append(
                f'<g style="animation: m{i} {LOOP}s linear infinite">'
                f'<circle cx="{x:.1f}" cy="{Y(v):.1f}" r="{4 if last else 3}" fill="{col}"/>'
                + (f'<text x="{x + 12:.1f}" y="{Y(v) + 5:.1f}" class="big" fill="{col}">{lab}</text>' if last else
                   f'<text x="{x:.1f}" y="{Y(v) + dy:.1f}" class="l" text-anchor="middle" fill="{col}">{lab}</text>')
                + '</g>')
        marks.append(f'<text x="{X(d):.1f}" y="{B + 18}" class="l" text-anchor="middle" style="animation: m{i} {LOOP}s linear infinite">day {d}</text>')

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="t">
<title id="t">1% better every day for a year: 1.01 to the power 365 is about 37.8. 1% worse every day: 0.99 to the power 365 is about 0.03. Small edges compound, in markets, in practice and in life.</title>
<style>
  .l {{ font: 400 11px {MONO}; fill: {DIM}; letter-spacing: .5px; }}
  .big {{ font: 800 18px {MONO}; }}
  .hd {{ font: 600 11px {MONO}; fill: {DIM}; letter-spacing: 2px; }}
  .cap {{ font: 500 14px {SANS}; fill: {DIM}; }}
  .num {{ font: 800 40px {MONO}; letter-spacing: -1px; }}
  .eq {{ font: 400 14px {MONO}; fill: {DIM}; }}
  .tag {{ font: italic 400 17px Georgia, 'Times New Roman', serif; fill: {INK}; }}
  #sweep {{ transform-box: fill-box; transform-origin: 0 0; animation: sweep {LOOP}s cubic-bezier(.4, 0, .6, 1) infinite; }}
  @keyframes sweep {{ 0% {{ transform: scaleX(0); }} {SWEEP * 100:.0f}%, 100% {{ transform: scaleX(1); }} }}
  .lines {{ animation: fade {LOOP}s linear infinite; }}
  @keyframes fade {{ 0%, 90% {{ opacity: 1; }} 100% {{ opacity: 0; }} }}
  {" ".join(frames)}
  @media (prefers-reduced-motion: reduce) {{ * {{ animation: none !important; }} }}
</style>
<defs><clipPath id="clip"><rect id="sweep" x="{L - 4}" y="0" width="{R - L + 8}" height="{H}"/></clipPath></defs>
<rect width="{W}" height="{H}" rx="10" fill="{BG}"/>
<rect x="0.5" y="0.5" width="{W - 1}" height="{H - 1}" rx="10" fill="none" stroke="{LINE}"/>
<text x="{L}" y="30" class="hd">THE MATHS OF SMALL HABITS</text>
<text x="{R}" y="30" class="l" text-anchor="end">one year · log scale</text>
{ticks}
<g class="lines" clip-path="url(#clip)">
  <path d="{path(1.01)}" fill="none" stroke="{ACC}" stroke-width="2.4" stroke-linecap="round"/>
  <path d="{path(0.99)}" fill="none" stroke="{AMB}" stroke-width="2.4" stroke-linecap="round"/>
</g>
{"".join(marks)}
<line x1="{L}" x2="{R}" y1="212" y2="212" stroke="{LINE}"/>
<g text-anchor="middle">
  <text x="{W * 0.32:.0f}" y="240" class="cap">1% better every day</text>
  <text x="{W * 0.32:.0f}" y="282" class="num" fill="{ACC}">37.8×</text>
  <text x="{W * 0.32:.0f}" y="308" class="eq">1.01<tspan dy="-7" font-size="10">365</tspan></text>
  <text x="{W * 0.68:.0f}" y="240" class="cap">1% worse every day</text>
  <text x="{W * 0.68:.0f}" y="282" class="num" fill="{AMB}">0.03×</text>
  <text x="{W * 0.68:.0f}" y="308" class="eq">0.99<tspan dy="-7" font-size="10">365</tspan></text>
  <text x="{W / 2:.0f}" y="340" class="tag">Small edges compound, in markets, in practice and in life.</text>
</g>
</svg>
'''


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "banner.svg").write_text(banner())
    (OUT / "footer.svg").write_text(footer())
    print("wrote", OUT / "banner.svg", "and", OUT / "footer.svg")

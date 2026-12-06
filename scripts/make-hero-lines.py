"""Draws public/images/brand/hero-lines.svg: the fine diagonal lines behind the homepage hero (hesis, 02:06 on
2026-11-28, after greed's hero: "give the hero background the image I sent you, but a bit more blurred"). Lines run
from the upper left to the lower right with a slow wave, packed close like silk, brighter in a few bands. Run it
again after changing the numbers here; the CSS blurs and fades it (.gh-lines in styles.css)."""
import math, pathlib

W, H = 2000, 1600
N, GAP, SLOPE = 170, 12.5, 0.42
out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">',
       '<g fill="none" stroke="#d7f1ec" stroke-linecap="round">']

def path(points):
    # Catmull-Rom through the points, written as cubic Béziers.
    d = f"M{points[0][0]:.0f} {points[0][1]:.0f}"
    for k in range(len(points) - 1):
        p0 = points[max(k - 1, 0)]; p1 = points[k]; p2 = points[k + 1]; p3 = points[min(k + 2, len(points) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{c1[0]:.0f} {c1[1]:.0f} {c2[0]:.0f} {c2[1]:.0f} {p2[0]:.0f} {p2[1]:.0f}"
    return d

for i in range(N):
    y0 = -SLOPE * W - 120 + i * GAP * 1.35
    amp = 46 + 34 * math.sin(i * 0.045)
    phase = i * 0.018
    pts = []
    for s in range(8):
        x = -100 + s * (W + 200) / 7
        pts.append((x, y0 + SLOPE * x + amp * math.sin(x / 640 + phase) + 18 * math.sin(x / 260 + i * 0.07)))
    sheen = 0.5 + 0.5 * math.sin(i * 0.085 + 1.2)
    op = 0.05 + 0.26 * sheen ** 3
    out.append(f'<path d="{path(pts)}" stroke-opacity="{op:.3f}" stroke-width="1.6"/>')

out.append("</g></svg>")
dest = pathlib.Path(__file__).resolve().parent.parent / "public/images/brand/hero-lines.svg"
dest.write_text("".join(out))
print(dest, dest.stat().st_size, "bytes")

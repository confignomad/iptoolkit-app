"""Draw IP Toolkit's icons: a bold "IP" over four blue address groups.

Shapes only (no font files), drawn at 4x and scaled down for smooth edges.
Writes the app icons into assets/ and the web/home-screen icons into
public/icons/. Needs Pillow (a dev tool only; the app doesn't ship it):

    pip install pillow
    python scripts/make-icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SS = 4                      # supersampling factor
BG_TOP, BG_BOTTOM = (11, 19, 36), (16, 44, 82)
INK = (230, 237, 243)
BLUE = (10, 132, 255)


def glyph(draw, s, ox=0, oy=0, scale=1.0, ink=INK, blue=BLUE):
    """The mark, laid out on a 1024 grid, then scaled by `scale` about the centre."""
    def p(x, y):
        cx, cy = 512, 512
        return (ox + (cx + (x - cx) * scale) * s / 1024, oy + (cy + (y - cy) * scale) * s / 1024)

    def rect(x0, y0, x1, y1, r, fill):
        (a, b), (c, d) = p(x0, y0), p(x1, y1)
        draw.rounded_rectangle((a, b, c, d), radius=r * scale * s / 1024, fill=fill)

    w = 112                                   # stroke width
    rect(232, 220, 232 + w, 690, 18, ink)     # I
    rect(440, 220, 440 + w, 690, 18, ink)     # P stem
    # P bowl: an outlined rounded rectangle joined to the stem.
    (a, b), (c, d) = p(440, 220), p(800, 540)
    draw.rounded_rectangle((a, b, c, d), radius=160 * scale * s / 1024,
                           outline=ink, width=round(w * scale * s / 1024))
    # Four address groups with colons between them: "▬:▬:▬:▬".
    x, y0, y1, gw, gap = 232, 790, 850, 108, 40
    for i in range(4):
        rect(x, y0, x + gw, y1, 30, blue)
        x += gw
        if i < 3:
            for cy in (800, 840):
                rect(x + gap / 2 - 9, cy - 9, x + gap / 2 + 9, cy + 9, 9, blue)
            x += gap


def background(size):
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    for yy in range(size):
        t = yy / (size - 1)
        d.line([(0, yy), (size, yy)],
               fill=tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM)))
    return img


def icon(size, scale=1.0):
    big = background(size * SS)
    glyph(ImageDraw.Draw(big), size * SS, scale=scale)
    return big.resize((size, size), Image.LANCZOS)


def transparent_glyph(size, scale, ink, blue):
    big = Image.new("RGBA", (size * SS, size * SS), (0, 0, 0, 0))
    glyph(ImageDraw.Draw(big), size * SS, scale=scale, ink=ink, blue=blue)
    return big.resize((size, size), Image.LANCZOS)


def main():
    assets, web = ROOT / "assets", ROOT / "public" / "icons"
    web.mkdir(parents=True, exist_ok=True)

    icon(1024).save(assets / "icon.png")                       # iOS: opaque, square
    icon(48).save(assets / "favicon.png")
    transparent_glyph(1024, 0.8, INK, BLUE).save(assets / "splash-icon.png")
    # Android adaptive icon: the mark inside the 66% safe zone.
    transparent_glyph(1024, 0.6, INK, BLUE).save(assets / "android-icon-foreground.png")
    transparent_glyph(1024, 0.6, (255, 255, 255), (255, 255, 255)).save(
        assets / "android-icon-monochrome.png")
    background(1024).save(assets / "android-icon-background.png")

    icon(180).save(web / "apple-touch-icon.png")               # iPhone home screen
    icon(192).save(web / "icon-192.png")
    icon(512).save(web / "icon-512.png")
    icon(512, scale=0.78).save(web / "icon-maskable-512.png")  # room for the mask
    print("icons written")


if __name__ == "__main__":
    main()

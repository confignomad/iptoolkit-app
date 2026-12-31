"""Draw IP Toolkit's icons: a bold "IP" on a toolbox, for this app and the desktop one.

Shapes only (no font files), drawn at 4x and scaled down for smooth edges.
Writes the app icons into assets/ and the web/home-screen icons into
public/icons/. Needs Pillow (a dev tool only; the app doesn't ship it):

    pip install pillow
    python scripts/make-icons.py
    python scripts/make-icons.py ../ip-toolkit/assets    # the desktop app's icons too
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SS = 4                      # supersampling factor
BG_TOP, BG_BOTTOM = (11, 19, 36), (16, 44, 82)
INK = (230, 237, 243)
BLUE = (10, 132, 255)
BOX = (31, 66, 116)         # the toolbox body: between the background and the blue


class Pen:
    """Draws on a 1024 grid, scaled by `scale` about the centre."""

    def __init__(self, img, scale):
        self.draw = ImageDraw.Draw(img)
        self.k = scale * img.width / 1024
        self.mid = img.width / 2

    def box(self, x0, y0, x1, y1):
        return [self.mid + (v - 512) * self.k for v in (x0, y0, x1, y1)]

    def rect(self, x0, y0, x1, y1, r, fill, corners=None):
        self.draw.rounded_rectangle(self.box(x0, y0, x1, y1), radius=r * self.k, fill=fill, corners=corners)

    def ring(self, x0, y0, x1, y1, r, width, color):
        self.draw.rounded_rectangle(self.box(x0, y0, x1, y1), radius=r * self.k,
                                    outline=color, width=round(width * self.k))


def letters(pen, top, bottom, w, ink):
    """"IP", centred, `w` = stroke width. The P's bowl is a bit over half its height."""
    bowl = w * 2.95                           # width of the P
    gap = w * 0.8
    left = 512 - (w + gap + bowl) / 2
    p = left + w + gap
    pen.rect(left, top, left + w, bottom, 14, ink)
    pen.rect(p, top, p + w, bottom, 14, ink)
    height = (bottom - top) * 0.64
    pen.ring(p, top, p + bowl, top + height, height / 2, w, ink)
    pen.rect(p, top, p + w * 1.3, top + w, 14, ink)   # square off the P's top left corner
    pen.rect(p, top + height - w, p + w * 1.3, top + height, 0, ink)


def toolbox(img, scale=1.0, small=False, one_color=None):
    """The mark. `small` leaves out the fine details; `one_color` is a silhouette."""
    pen = Pen(img, scale)
    ink, blue = one_color or INK, one_color or BLUE
    body, clear = one_color or BOX, (0, 0, 0, 0)
    on_box = clear if one_color else INK      # in a silhouette, "IP" is cut out
    if small:
        pen.ring(332, 96, 692, 390, 90, 84, ink)                  # handle
        pen.rect(72, 250, 952, 400, 60, blue, (True, True, False, False))
        pen.rect(72, 400, 952, 940, 60, body, (False, False, True, True))
        letters(pen, 470, 876, 98, on_box)
        return
    pen.ring(362, 134, 662, 350, 80, 56, ink)                     # handle
    pen.rect(132, 252, 892, 368, 44, blue)                        # lid
    pen.rect(132, 386, 892, 896, 44, body)                        # body
    for x in (232, 724):                                          # latches
        pen.rect(x, 334, x + 68, 430, 16, clear if one_color else INK)
    letters(pen, 458, 758, 72, on_box)
    # Four address groups with colons between them: "▬:▬:▬:▬".
    x, gw, gap = 302, 78, 36
    for i in range(4):
        pen.rect(x, 804, x + gw, 846, 21, clear if one_color else BLUE)
        x += gw
        if i < 3:
            for y in (812, 838):
                pen.rect(x + gap / 2 - 7, y - 7, x + gap / 2 + 7, y + 7, 7, clear if one_color else BLUE)
            x += gap


def background(size):
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / (size - 1)
        d.line([(0, y), (size, y)],
               fill=tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM)))
    return img


def mark(size, **options):
    """Just the toolbox, on a transparent square."""
    big = Image.new("RGBA", (size * SS, size * SS), (0, 0, 0, 0))
    toolbox(big, **options)
    return big.resize((size, size), Image.LANCZOS)


def icon(size, scale=1.0):
    """Opaque and square: phones round the corners themselves."""
    img, top = background(size), mark(size, scale=scale)
    img.paste(top, (0, 0), top)
    return img


def tile(size, small=None):
    """With rounded corners, for the desktop and the browser tab, where nothing rounds them.
    Up to 48 pixels it is the simpler drawing, unless `small` says otherwise."""
    if small is None:
        small = size <= 48
    img = background(size).convert("RGBA")
    mask = Image.new("L", (size * SS, size * SS), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * SS - 1, size * SS - 1),
                                           radius=size * SS * 0.2, fill=255)
    img.alpha_composite(mark(size, scale=0.86 if small else 0.94, small=small))
    img.putalpha(mask.resize((size, size), Image.LANCZOS))
    return img


def main():
    assets, web = ROOT / "assets", ROOT / "public" / "icons"
    web.mkdir(parents=True, exist_ok=True)

    icon(1024).save(assets / "icon.png")                       # iOS: opaque, square
    tile(48).save(assets / "favicon.png")                      # Expo makes favicon.ico from it
    mark(1024, scale=0.8).save(assets / "splash-icon.png")
    # Android adaptive icon: the mark inside the 66% safe zone.
    mark(1024, scale=0.68).save(assets / "android-icon-foreground.png")
    mark(1024, scale=0.68, one_color=(255, 255, 255)).save(assets / "android-icon-monochrome.png")
    background(1024).save(assets / "android-icon-background.png")

    icon(180).save(web / "apple-touch-icon.png")               # iPhone home screen
    icon(192).save(web / "icon-192.png")
    icon(512).save(web / "icon-512.png")
    icon(512, scale=0.82).save(web / "icon-maskable-512.png")  # room for the mask

    if len(sys.argv) > 1:
        desktop = Path(sys.argv[1])
        sizes = (256, 128, 64, 48, 32, 24, 16)
        images = [tile(s) for s in sizes]
        images[0].save(desktop / "icon.ico", sizes=[(s, s) for s in sizes], append_images=images[1:])
        # The system shrinks this one for the title bar, so use the simpler drawing.
        tile(64, small=True).save(desktop / "icon-window.png")
    print("icons written")


if __name__ == "__main__":
    main()

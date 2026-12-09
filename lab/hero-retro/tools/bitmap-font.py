"""Writes the hero terminal's bitmap font as web fonts, for the retro hero lab.

The glyphs are the ones the CRT draws (src/hero/ttyFont.ts: the X11 misc-fixed 8x13 font,
public domain), with its pixels taller than wide as on the screen (3:4). Two cuts:

  vt-fixed.woff   every pixel a filled cell, the way the screen shows it
  vt-matrix.woff  every pixel a round dot, the way a dot-matrix printer would print it
  vt-fixed-bold.woff  the same font's bold (X11 8x13B, also public domain), for headlines

The .woff files are committed: run this again only to change them (it needs the X fonts, xfonts-base).

    uv run --no-project --with fonttools --with pillow python -I lab/hero-retro/tools/bitmap-font.py \
        src/hero/ttyFont.ts lab/hero-retro/fonts
"""
import base64
import gzip
import io
import math
import pathlib
import re
import sys

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

SRC, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
W, H, ASC = 8, 13, 11            # the cell, and the rows above the baseline
PW, PH = 75, 100                 # a pixel, in font units: taller than wide, as on the screen
UPM = H * PH                     # the font size is the cell's height
CODES = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100))

packed = ''.join(re.findall(r"'([A-Za-z0-9+/=]+)'", SRC.read_text().split('const PACKED')[1].split(';')[0]))
raw = base64.b64decode(packed)
rows = {chr(c): list(raw[i * H:(i + 1) * H]) for i, c in enumerate(CODES)}
# the ones tty.ts draws itself (a tilde at mid height, an ellipsis, a curly apostrophe, a dash), and a block
rows['~'] = [0, 0, 0, 0, 0, 0x32, 0x4C, 0, 0, 0, 0, 0, 0]
rows['…'] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0x92, 0x92, 0, 0]
rows['’'] = [0, 0, 0x18, 0x08, 0x10, 0, 0, 0, 0, 0, 0, 0, 0]
rows['—'] = [0, 0, 0, 0, 0, 0, 0xFF, 0, 0, 0, 0, 0, 0]
rows['█'] = [0xFF] * H
rows['▒'] = [0xAA, 0x55] * 6 + [0xAA]
EXTRA = {ch: rows[ch] for ch in '~…’—█▒'}


def pcf_rows(source):
    """The same reading as scripts/tty-font.py: each glyph's pixels into 13 row bytes."""
    from PIL import PcfFontFile
    font = PcfFontFile.PcfFontFile(io.BytesIO(gzip.open(source).read()))
    assert 'Public domain' in font._load_properties().get(b'COPYRIGHT', b'').decode()
    out = {}
    for code in CODES:
        bits = [0] * H
        glyph = font.glyph[code]
        if glyph:
            _, (left, top, _, _), src, image = glyph
            bitmap = image.crop(src).convert('1') if image else None
            if bitmap:
                for y in range(bitmap.height):
                    for x in range(bitmap.width):
                        if bitmap.getpixel((x, y)):
                            cx, cy = left + x, ASC + top + y
                            if 0 <= cx < W and 0 <= cy < H:
                                bits[cy] |= 0x80 >> cx
        out[chr(code)] = bits
    return out


def pixels(bits):
    for r, byte in enumerate(bits):
        for c in range(W):
            if byte & (0x80 >> c):
                yield r, c


def cells(pen, bits):
    """Each row's runs as rectangles, a run merged down while the rows below repeat it."""
    runs = []
    for r, byte in enumerate(bits):
        c = 0
        while c < W:
            if byte & (0x80 >> c):
                s = c
                while c < W and byte & (0x80 >> c):
                    c += 1
                runs.append([r, r + 1, s, c])
            else:
                c += 1
    merged = []
    for run in runs:
        prev = next((m for m in merged if m[1] == run[0] and m[2] == run[2] and m[3] == run[3]), None)
        if prev:
            prev[1] = run[1]
        else:
            merged.append(run)
    for r0, r1, c0, c1 in merged:
        x0, x1, y1, y0 = c0 * PW, c1 * PW, (ASC - r0) * PH, (ASC - r1) * PH
        pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()


def dots(pen, bits):
    """Each pixel a round dot a little wider than the cell, so a row's dots touch and the rows don't."""
    rad, n = PH * 0.41, 20
    for r, c in pixels(bits):
        cx, cy = c * PW + PW / 2, (ASC - r) * PH - PH / 2
        pts = [(round(cx + rad * math.cos(-2 * math.pi * k / n)), round(cy + rad * math.sin(-2 * math.pi * k / n))) for k in range(n)]
        pen.moveTo(pts[0])
        for p in pts[1:]:
            pen.lineTo(p)
        pen.closePath()


def build(name, family, draw, table=None):
    table = table or rows
    order, cmap, glyphs, metrics = ['.notdef'], {}, {}, {}
    pen = TTGlyphPen(None)
    glyphs['.notdef'] = pen.glyph()
    metrics['.notdef'] = (W * PW, 0)
    for ch, bits in table.items():
        gname = 'uni%04X' % ord(ch)
        pen = TTGlyphPen(None)
        draw(pen, bits)
        glyphs[gname] = pen.glyph()
        order.append(gname)
        cmap[ord(ch)] = gname
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    glyf = fb.font['glyf']
    for g in order:
        gl = glyf[g]
        gl.recalcBounds(glyf)
        metrics[g] = (W * PW, getattr(gl, 'xMin', 0) if gl.numberOfContours else 0)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=ASC * PH, descent=-(H - ASC) * PH)
    fb.setupNameTable({'familyName': family, 'styleName': 'Regular', 'copyright': 'X11 misc-fixed 8x13: public domain'})
    fb.setupOS2(sTypoAscender=ASC * PH, sTypoDescender=-(H - ASC) * PH, sTypoLineGap=0,
                usWinAscent=ASC * PH, usWinDescent=(H - ASC) * PH, sxHeight=7 * PH, sCapHeight=9 * PH,
                fsSelection=0x40 | 0x80, version=4)
    fb.setupPost(isFixedPitch=1)
    fb.font.flavor = 'woff'
    OUT.mkdir(parents=True, exist_ok=True)
    fb.save(str(OUT / name))
    print(name, (OUT / name).stat().st_size, 'bytes,', len(order), 'glyphs')


build('vt-fixed.woff', 'VT Fixed', cells)
build('vt-matrix.woff', 'VT Matrix', dots)
bold = pcf_rows('/usr/share/fonts/X11/misc/8x13B-ISO8859-1.pcf.gz')
bold.update({ch: [b | (b >> 1) for b in bits] for ch, bits in EXTRA.items() if ch not in '█▒'})
bold.update({ch: EXTRA[ch] for ch in '█▒'})
build('vt-fixed-bold.woff', 'VT Fixed Bold', cells, bold)

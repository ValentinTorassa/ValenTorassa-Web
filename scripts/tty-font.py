#!/usr/bin/env python3
"""Writes src/hero/ttyFont.ts: the hero terminal's bitmap font, packed for the browser.

The glyphs are the X11 "misc-fixed" 8x13 font, ISO 8859-1, which ships with the X fonts
(Debian: xfonts-base, /usr/share/fonts/X11/misc/8x13-ISO8859-1.pcf.gz). It is in the public
domain; its own COPYRIGHT property reads "Public domain font.  Share and enjoy."

Each glyph is 13 rows of 8 pixels, one byte per row, the leftmost pixel in the high bit, for
the printable codes 0x20-0x7E and then 0xA0-0xFF (191 glyphs). Run it again only to change the
font:

    python3 scripts/tty-font.py [path to the .pcf.gz]
"""
import base64
import gzip
import io
import pathlib
import sys

from PIL import PcfFontFile

SOURCE = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/fonts/X11/misc/8x13-ISO8859-1.pcf.gz'
OUT = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'hero' / 'ttyFont.ts'
W, H, ASCENT = 8, 13, 11
CODES = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100))

font = PcfFontFile.PcfFontFile(io.BytesIO(gzip.open(SOURCE).read()))
notice = font._load_properties().get(b'COPYRIGHT', b'').decode()
assert 'Public domain' in notice, f'not the public-domain font: {notice!r}'

data = bytearray()
for code in CODES:
    rows = [0] * H
    glyph = font.glyph[code]
    if glyph:
        _, (left, top, _, _), src, image = glyph
        bitmap = image.crop(src).convert('1') if image else None
        if bitmap:
            for y in range(bitmap.height):
                for x in range(bitmap.width):
                    if bitmap.getpixel((x, y)):
                        cx, cy = left + x, ASCENT + top + y
                        if 0 <= cx < W and 0 <= cy < H:
                            rows[cy] |= 0x80 >> cx
    data.extend(rows)

encoded = base64.b64encode(bytes(data)).decode()
lines = [encoded[i:i + 96] for i in range(0, len(encoded), 96)]
OUT.write_text(
    '/**\n'
    ' * The hero terminal\'s font: the X11 "misc-fixed" 8x13 bitmap font, ISO 8859-1, in the public\n'
    ' * domain ("Public domain font.  Share and enjoy."). Written by scripts/tty-font.py: 13 bytes per\n'
    ' * glyph, one per row, the leftmost pixel in the high bit, for 0x20-0x7E and then 0xA0-0xFF.\n'
    ' */\n'
    f'export const GLYPH_W = {W};\n'
    f'export const GLYPH_H = {H};\n\n'
    'const PACKED =\n'
    + '\n'.join(f"  '{line}'{' +' if i < len(lines) - 1 else ';'}" for i, line in enumerate(lines))
    + '\n\n'
    'let rows: Uint8Array | null = null;\n\n'
    '/** The 13 row bytes of a character, `?` for one the font does not have. */\n'
    'export function glyph(char: string): Uint8Array {\n'
    '  if (!rows) rows = Uint8Array.from(atob(PACKED), (c) => c.charCodeAt(0));\n'
    '  const code = char.charCodeAt(0);\n'
    '  const index = code >= 0x20 && code < 0x7f ? code - 0x20 : code >= 0xa0 && code <= 0xff ? 95 + code - 0xa0 : 0x3f - 0x20;\n'
    f'  return rows.subarray(index * {H}, index * {H} + {H});\n'
    '}\n'
)
print(f'{OUT}: {len(CODES)} glyphs, {len(data)} bytes')

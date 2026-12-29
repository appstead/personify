"""Puts the lines of text under the rendered row of keycaps."""
import sys
from PIL import Image, ImageDraw, ImageFont
raw, out, size, title, line = sys.argv[1], sys.argv[2], tuple(map(int, sys.argv[3].split('x'))), sys.argv[4], sys.argv[5]
black, bold = sys.argv[6], sys.argv[7]
top, big, small = map(int, sys.argv[8].split(','))
im = Image.open(raw).convert('RGB')
W, H = im.size
d = ImageDraw.Draw(im)
k = W / size[0]
d.text((W / 2, top * k), title, font=ImageFont.truetype(black, round(big * k)), fill='#221C46', anchor='mm')
d.text((W / 2, (top + big * 0.55 + small * 1.15) * k), line, font=ImageFont.truetype(bold, round(small * k)), fill='#3B2A3A', anchor='mm')
im.resize(size, Image.LANCZOS).save(out, optimize=True)

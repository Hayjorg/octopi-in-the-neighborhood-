# Make a texture tile seamlessly: python3 tools/seamless.py in.png textures/out.jpg
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
s = min(im.size); im = im.crop((0, 0, s, s)).resize((512, 512), Image.LANCZOS)
off = ImageChops.offset(im, 256, 256)
# mask: white (use original) in the middle, black (use offset copy) near the edges
m = Image.new('L', (512, 512), 0); d = ImageDraw.Draw(m)
d.ellipse((60, 60, 452, 452), fill=255)
m = m.filter(ImageFilter.GaussianBlur(60))
out = Image.composite(im, off, m)
out.save(dst, quality=82)
print(out.size)

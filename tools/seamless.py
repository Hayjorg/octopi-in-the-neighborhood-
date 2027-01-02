# Make a texture tile seamlessly: python3 tools/seamless.py in.png textures/out.jpg
# Also prints how strong each edge join is next to the normal detail in the picture. Check only: seamless.py --check textures/*.jpg
import glob, sys
from PIL import Image, ImageChops
S = 512

def blend(im):
    """Cross-fade with a half-shifted copy, sideways first and then up-down. At the edges only the shifted copy shows,
    so they match; in the middle, where the shifted copy has its own join, only the original shows."""
    ramp = Image.new('L', (S, 1))
    for x in range(S):
        t = max(0.0, min(1.0, (min(x, S - 1 - x) - 6) / 60))
        ramp.putpixel((x, 0), round(255 * t * t * (3 - 2 * t)))
    side = ramp.resize((S, S), Image.NEAREST)
    im = Image.composite(im, ImageChops.offset(im, S // 2, 0), side)
    return Image.composite(im, ImageChops.offset(im, 0, S // 2), side.transpose(Image.ROTATE_90))

def steps_of(im):
    """Mean step between each column and the next, all the way round."""
    w, h = im.size; diff = ImageChops.difference(im, ImageChops.offset(im, -1, 0))
    return [sum(diff.crop((x, 0, x + 1, h)).tobytes()) / h for x in range(w)]

def calm(im):
    """The tile already repeats, so slide it round until its edges fall on a calm spot, not on a plank gap."""
    sx, sy = steps_of(im.convert('L')), steps_of(im.convert('L').transpose(Image.TRANSPOSE))
    return ImageChops.offset(im, -(sx.index(min(sx)) + 1), -(sy.index(min(sy)) + 1))

def joins(path):
    """For each direction: mean step across the edge join, and the typical (median) and strong (95th percentile) step inside."""
    im = Image.open(path).convert('L'); out = []
    for turned in (im, im.transpose(Image.TRANSPOSE)):
        steps = steps_of(turned)
        inner = sorted(steps[:-1]); out.append((steps[-1], inner[len(inner) // 2], inner[int(len(inner) * 0.95)]))
    return out

def report(path):
    good = True
    for name, (edge, mid, strong) in zip(('sideways', 'up-down'), joins(path)):
        good &= edge <= strong
        print(f'{path} {name}: edge join {edge:.2f}, detail {mid:.2f} typical, {strong:.2f} strong{"" if edge <= strong else "  <- SEAM"}')
    return good

if __name__ == '__main__':
    if sys.argv[1] == '--check':
        sys.exit(0 if all([report(f) for a in sys.argv[2:] for f in sorted(glob.glob(a))]) else 1)
    src, dst = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert('RGB')
    s = min(im.size); k = s // 16  # trim the rim, where image tools like to paint a frame
    calm(blend(im.crop((k, k, s - k, s - k)).resize((S, S), Image.LANCZOS))).save(dst, quality=82)
    report(dst)

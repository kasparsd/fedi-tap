"""Shrink the screenshots (256-colour palette with dithering: about 60% smaller, visually the same).
Run by `npm run screenshots` after the capture; skipped when Pillow isn't installed."""
import glob
import os
import sys

try:
    from PIL import Image
except ImportError:
    print("Pillow not installed; screenshots left as captured.")
    sys.exit(0)

root = os.path.join(os.path.dirname(__file__), "..", "..", "..", "docs", "native", "mocks")
before = after = 0
for f in glob.glob(os.path.join(root, "*", "*.png")):
    before += os.path.getsize(f)
    im = Image.open(f)
    if im.mode == "P":
        after += os.path.getsize(f)
        continue
    q = im.convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    q.save(f, optimize=True)
    after += os.path.getsize(f)
print(f"images: {before // 1024} KB -> {after // 1024} KB")

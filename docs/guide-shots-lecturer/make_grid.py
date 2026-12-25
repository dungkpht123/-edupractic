from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

font = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 12)
for folder in [Path(r"D:\IT\education\docs\guide-shots-lecturer"), Path(r"D:\IT\education\docs\guide-shots-mentor")]:
    out = folder / "grid"
    out.mkdir(exist_ok=True)
    for p in sorted(folder.glob("0*.png")):
        im = Image.open(p).convert("RGB")
        d = ImageDraw.Draw(im)
        w, h = im.size
        step = 50 if w < 1200 else 100
        for x in range(0, w, step):
            d.line([(x, 0), (x, h)], fill=(255, 0, 0), width=1)
            d.text((x + 2, 2), str(x), fill=(255, 0, 0), font=font)
        for y in range(0, h, step):
            d.line([(0, y), (w, y)], fill=(0, 0, 255), width=1)
            d.text((2, y + 2), str(y), fill=(0, 0, 255), font=font)
        im.save(out / p.name)
        print(folder.name, p.name, w, h)

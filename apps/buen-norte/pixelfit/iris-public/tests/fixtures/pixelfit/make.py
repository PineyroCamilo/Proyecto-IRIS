"""Test pictures for PixelFit, drawn from scratch. pip install pillow numpy; python make.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

here = Path(__file__).parent
rng = np.random.default_rng(7)

def landscape(w, h):
    y = np.linspace(0, 1, h)[:, None]; x = np.linspace(0, 1, w)[None, :]
    sky = np.stack([np.broadcast_to(a + (b - a) * y, (h, w)) for a, b in ((96, 246), (132, 214), (158, 178))], -1).astype(float)
    sun = np.exp(-(((x - .68) * w) ** 2 + ((y - .47) * h) ** 2) / (h * .10) ** 2)[..., None]
    img = sky + sun * np.array([60, 60, 60])
    for i, (base, amp, col) in enumerate(((.55, .07, (128, 146, 140)), (.63, .09, (88, 112, 98)), (.75, .06, (52, 78, 62)), (.88, .05, (28, 46, 38)))):
        ridge = base + amp * np.sin(x[0] * (5 + i * 3) + i * 2) + sum(rng.normal(0, amp * .16) * np.sin(x[0] * f + rng.uniform(0, 6)) for f in (17, 29, 47, 83))
        img[y[:, 0][:, None] > ridge[None, :]] = col
    img += rng.normal(0, 5, img.shape)
    return Image.fromarray(np.clip(img, 0, 255).astype("uint8"))

photo = landscape(1600, 1200)
photo.save(here / "photo.jpg", quality=88)
exif = Image.Exif(); exif[274] = 6; exif[271] = "SECRET-CAMERA"; exif.get_ifd(34853)[1] = "S"; exif.get_ifd(34853)[2] = (34.0, 54.0, 11.0)
photo.resize((800, 600)).save(here / "rotated.jpg", quality=80, exif=exif)
logo = Image.new("RGBA", (600, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(logo); d.ellipse((150, 80, 450, 320), fill=(193, 139, 81, 255)); d.ellipse((255, 160, 345, 240), fill=(0, 0, 0, 0))
logo.save(here / "transparent.png")
photo.resize((900, 1200)).filter(ImageFilter.GaussianBlur(1)).save(here / "portrait.webp", quality=70)
frames = [Image.new("P", (120, 90), i) for i in range(3)]; frames[0].putpalette([200, 80, 60, 60, 120, 200, 40, 160, 90] + [0] * 759); [f.putpalette(frames[0].getpalette()) for f in frames]
frames[0].save(here / "animated.gif", save_all=True, append_images=frames[1:], duration=100, loop=0)
(here / "damaged.jpg").write_bytes((here / "photo.jpg").read_bytes()[:400])
(here / "fake.jpg").write_text("This is a text file with the wrong name.")

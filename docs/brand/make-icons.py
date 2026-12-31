# Xera app icons from the building-blocks X (docs/brand/logo-concepts/xera-blocks.svg).
# Usage, from the repo root: python3 -I docs/brand/make-icons.py
from PIL import Image, ImageDraw
NAVY, YELLOW, WHITE = (11, 46, 89, 255), (245, 184, 46, 255), (255, 255, 255, 255)
BLOCKS = [(0, 0), (4, 0), (1, 1), (3, 1), (2, 2), (1, 3), (3, 3), (0, 4), (4, 4)]
S = 4  # supersample

def draw(size, fill, bg=None, rounded=False, mono=False, block=WHITE):
    big = size * S
    im = Image.new('RGBA', (big, big), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if bg:
        if rounded: d.rounded_rectangle([0, 0, big - 1, big - 1], radius=big * 0.28, fill=bg)
        else: d.rectangle([0, 0, big, big], fill=bg)
    if fill:
        cell = big * fill / 5; o = (big - cell * 5) / 2
        for c, r in BLOCKS:
            x, y = o + c * cell + cell * 0.06, o + r * cell + cell * 0.06
            col = WHITE if mono else (YELLOW if (c, r) == (2, 2) else block)
            d.rounded_rectangle([x, y, x + cell * 0.88, y + cell * 0.88], radius=cell * 0.18, fill=col)
    return im.resize((size, size), Image.LANCZOS)

A = 'mobile/assets/images'
draw(1024, 0.56, NAVY).save(f'{A}/icon.png')
draw(512, 0, NAVY).save(f'{A}/android-icon-background.png')
draw(512, 0.42).save(f'{A}/android-icon-foreground.png')
draw(432, 0.42, mono=True).save(f'{A}/android-icon-monochrome.png')
draw(400, 0.62).save(f'{A}/splash-icon.png')
draw(48, 0.62, NAVY, rounded=True).save(f'{A}/favicon.png')
draw(256, 0.62, NAVY, rounded=True).save('src/app/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
print('icons written')

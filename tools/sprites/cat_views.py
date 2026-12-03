"""林慢慢 six-view turnaround (sitting pose, tail tucked behind)."""
from PIL import Image, ImageDraw, ImageFont, ImageOps
import subprocess
import os
os.makedirs("out", exist_ok=True)
from cat_sprite import PAL, rgba, outline, edge_line

W, H = 56, 56   # every view uses the same canvas so scale lines up
GROUND = 51


def canvas():
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def mask():
    m = Image.new("1", (W, H), 0)
    return m, ImageDraw.Draw(m)


def edge_all(img, m, color="O"):
    w, h = img.size
    px, mm = img.load(), m.load()
    for y in range(h):
        for x in range(w):
            if mm[x, y]:
                for dx, dy in ((0, 1), (1, 0), (-1, 0), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and not mm[nx, ny] and px[nx, ny][3] > 0:
                        px[x, y] = rgba(color)
                        break


OX = 4  # shift front/back views to centre them in the 56-wide canvas


def head_front(img, ox=OX):
    head, hd = canvas()
    hmask, hm = mask()
    ears = [[(9 + ox, 14), (12 + ox, 2), (20 + ox, 9)], [(39 + ox, 14), (36 + ox, 2), (28 + ox, 9)]]
    for e in ears:
        hd.polygon(e, fill=rgba("M"))
        hm.polygon(e, fill=1)
    hd.polygon([(12 + ox, 12), (13 + ox, 5), (18 + ox, 10)], fill=rgba("P"))
    hd.polygon([(36 + ox, 12), (35 + ox, 5), (30 + ox, 10)], fill=rgba("P"))
    hd.ellipse((7 + ox, 7, 41 + ox, 31), fill=rgba("L"))
    hm.ellipse((7 + ox, 7, 41 + ox, 31), fill=1)
    hd.chord((10 + ox, 7, 38 + ox, 22), 180, 360, fill=rgba("M"))
    for x, t, b in ((19, 9, 14), (21, 8, 15), (23, 7, 16), (25, 7, 16), (27, 8, 15), (29, 9, 14)):
        hd.line((x + ox, t, x + ox, b), fill=rgba("D"))
    hd.ellipse((17 + ox, 19, 31 + ox, 30), fill=rgba("W"))
    hd.line((8 + ox, 19, 12 + ox, 20), fill=rgba("D"))
    hd.line((9 + ox, 22, 13 + ox, 22), fill=rgba("D"))
    hd.line((40 + ox, 19, 36 + ox, 20), fill=rgba("D"))
    hd.line((39 + ox, 22, 35 + ox, 22), fill=rgba("D"))
    for ex in (13, 29):
        ex += ox
        hd.line((ex, 17, ex + 6, 17), fill=rgba("O"))
        hd.point((ex - 1, 18), fill=rgba("O"))
        hd.line((ex + 1, 18, ex + 5, 18), fill=rgba("E"))
        hd.point((ex + 3, 18), fill=rgba("O"))
    hd.line((23 + ox, 22, 25 + ox, 22), fill=rgba("N"))
    hd.point((24 + ox, 23), fill=rgba("N"))
    hd.point((24 + ox, 24), fill=rgba("D"))
    hd.point((23 + ox, 25), fill=rgba("D"))
    hd.point((25 + ox, 25), fill=rgba("D"))
    img.alpha_composite(head)
    return hmask


def front():
    img, d = canvas()
    o = OX
    d.ellipse((11 + o, 28, 37 + o, 50), fill=rgba("G"))
    d.ellipse((14 + o, 22, 34 + o, 42), fill=rgba("G"))
    d.arc((10 + o, 32, 22 + o, 46), 110, 250, fill=rgba("D"), width=2)
    d.arc((13 + o, 36, 19 + o, 43), 110, 250, fill=rgba("D"), width=1)
    d.arc((26 + o, 32, 38 + o, 46), -70, 70, fill=rgba("D"), width=2)
    d.arc((29 + o, 36, 35 + o, 43), -70, 70, fill=rgba("D"), width=1)
    d.ellipse((18 + o, 25, 30 + o, 41), fill=rgba("W"))
    d.line((19 + o, 33, 20 + o, 34), fill=rgba("M"))
    d.line((29 + o, 33, 28 + o, 34), fill=rgba("M"))
    lm, lmd = mask()
    d.rectangle((18 + o, 36, 29 + o, 47), fill=rgba("L"))
    lmd.rectangle((18 + o, 36, 29 + o, 47), fill=1)
    for y in (39, 42):
        d.line((19 + o, y, 22 + o, y), fill=rgba("M"))
        d.line((25 + o, y, 28 + o, y), fill=rgba("M"))
    hm = head_front(img)
    edge_line(img, hm)
    edge_line(img, lm)
    d.line((23 + o, 37, 23 + o, 46), fill=rgba("O"))
    for p in ((17, 45, 24, 51), (23, 45, 30, 51)):
        d.ellipse((p[0] + o, p[1], p[2] + o, p[3]), fill=rgba("L"), outline=rgba("O"))
    for x in (19, 21, 25, 27):
        d.point((x + 1 + o, 49), fill=rgba("M"))
    return outline(img)


def back():
    img, d = canvas()
    o = OX
    # tail curls out to the right along the ground
    d.ellipse((24 + o, 46, 49, 53), fill=rgba("G"))
    for x in (34, 39, 44):
        d.line((x + o - 2, 46, x + o - 3, 53), fill=rgba("D"), width=2)
    d.ellipse((45, 47, 50, 52), fill=rgba("D"))
    d.ellipse((11 + o, 28, 37 + o, 50), fill=rgba("G"))
    d.ellipse((14 + o, 22, 34 + o, 42), fill=rgba("G"))
    # bullseye swirls on the haunches, spine stripe
    d.arc((10 + o, 32, 22 + o, 46), 110, 250, fill=rgba("D"), width=2)
    d.arc((26 + o, 32, 38 + o, 46), -70, 70, fill=rgba("D"), width=2)
    d.line((24 + o, 26, 24 + o, 48), fill=rgba("D"), width=2)
    d.line((21 + o, 28, 21 + o, 44), fill=rgba("D"))
    d.line((27 + o, 28, 27 + o, 44), fill=rgba("D"))
    # back of the head: crown stripes continue down to the neck
    head, hd = canvas()
    hmask, hm = mask()
    ears = [[(9 + o, 14), (12 + o, 2), (20 + o, 9)], [(39 + o, 14), (36 + o, 2), (28 + o, 9)]]
    for e in ears:
        hd.polygon(e, fill=rgba("G"))
        hm.polygon(e, fill=1)
    hd.ellipse((7 + o, 7, 41 + o, 31), fill=rgba("M"))
    hm.ellipse((7 + o, 7, 41 + o, 31), fill=1)
    for x, t, b in ((17, 10, 26), (20, 8, 30), (23, 7, 31), (25, 7, 31), (28, 8, 30), (31, 10, 26)):
        hd.line((x + o, t, x + o, b), fill=rgba("D"))
    hd.arc((9 + o, 14, 21 + o, 30), 120, 220, fill=rgba("D"))
    hd.arc((27 + o, 14, 39 + o, 30), -40, 60, fill=rgba("D"))
    img.alpha_composite(head)
    edge_line(img, hmask)
    return outline(img)


def side_left():
    """Cat facing left."""
    img, d = canvas()
    # tail lies behind along the ground
    d.ellipse((34, 46, 55, 53), fill=rgba("G"))
    for x in (40, 45, 50):
        d.line((x, 46, x - 1, 53), fill=rgba("D"), width=2)
    d.ellipse((50, 47, 55, 52), fill=rgba("D"))
    # haunch with bullseye
    d.ellipse((20, 27, 46, 51), fill=rgba("G"))
    d.arc((24, 31, 42, 48), 0, 360, fill=rgba("D"), width=2)
    d.ellipse((30, 37, 36, 42), fill=rgba("D"))
    # torso
    d.ellipse((12, 22, 34, 46), fill=rgba("G"))
    d.arc((16, 26, 30, 42), 200, 340, fill=rgba("D"), width=2)
    d.ellipse((11, 26, 20, 43), fill=rgba("W"))
    # hind paw tucked forward
    hp, hpd = mask()
    d.ellipse((24, 46, 35, 51), fill=rgba("L"))
    hpd.ellipse((24, 46, 35, 51), fill=1)
    # front leg
    lm, lmd = mask()
    d.rectangle((14, 37, 19, 47), fill=rgba("L"))
    lmd.rectangle((14, 37, 19, 47), fill=1)
    for y in (40, 43):
        d.line((15, y, 18, y), fill=rgba("M"))
    # head in profile, flat face
    head, hd = canvas()
    hmask, hm = mask()
    hd.polygon([(22, 10), (27, 2), (31, 12)], fill=rgba("G"))   # far ear
    hm.polygon([(22, 10), (27, 2), (31, 12)], fill=1)
    hd.ellipse((7, 8, 31, 31), fill=rgba("L"))
    hm.ellipse((7, 8, 31, 31), fill=1)
    hd.polygon([(13, 11), (17, 1), (24, 10)], fill=rgba("M"))   # near ear
    hm.polygon([(13, 11), (17, 1), (24, 10)], fill=1)
    hd.polygon([(15, 9), (17, 4), (20, 9)], fill=rgba("P"))
    hd.chord((8, 8, 33, 22), 200, 360, fill=rgba("M"))
    for x0, y0, x1, y1 in ((13, 10, 29, 13), (12, 12, 30, 16), (14, 14, 31, 19)):
        hd.line((x0 + 4, y0, x1, y1), fill=rgba("D"))
    hd.ellipse((5, 20, 13, 28), fill=rgba("W"))
    hm.ellipse((5, 20, 13, 28), fill=1)
    hd.ellipse((11, 24, 18, 30), fill=rgba("W"))
    hd.line((10, 17, 14, 17), fill=rgba("O"))
    hd.line((11, 18, 13, 18), fill=rgba("E"))
    hd.point((15, 18), fill=rgba("O"))
    hd.line((21, 21, 27, 22), fill=rgba("D"))
    hd.line((20, 24, 26, 25), fill=rgba("D"))
    hd.line((5, 21, 6, 21), fill=rgba("N"))
    hd.point((5, 22), fill=rgba("N"))
    hd.point((6, 25), fill=rgba("D"))
    img.alpha_composite(head)
    edge_line(img, hmask)
    edge_line(img, lm)
    edge_line(img, hp)
    d.ellipse((12, 45, 20, 51), fill=rgba("L"), outline=rgba("O"))
    d.point((14, 49), fill=rgba("M"))
    d.point((16, 49), fill=rgba("M"))
    return outline(img)


def top():
    """Looking down; the cat's front faces the bottom of the image."""
    img, d = canvas()
    # tail curls round the right side
    d.ellipse((38, 8, 47, 44), fill=rgba("G"))
    for y in (14, 20, 26, 32):
        d.line((38, y, 47, y + 1), fill=rgba("D"), width=2)
    d.ellipse((39, 39, 46, 45), fill=rgba("D"))
    # back and haunches
    d.ellipse((11, 3, 41, 40), fill=rgba("G"))
    d.line((26, 4, 26, 30), fill=rgba("D"), width=2)
    d.line((22, 6, 22, 28), fill=rgba("D"))
    d.line((30, 6, 30, 28), fill=rgba("D"))
    d.arc((11, 6, 25, 30), 100, 260, fill=rgba("D"), width=2)
    d.arc((27, 6, 41, 30), -80, 80, fill=rgba("D"), width=2)
    # front paws peeking out under the chin
    pm, pmd = mask()
    for x0 in (19, 26):
        d.ellipse((x0, 46, x0 + 7, 53), fill=rgba("L"))
        pmd.ellipse((x0, 46, x0 + 7, 53), fill=1)
    # head seen from above
    head, hd = canvas()
    hmask, hm = mask()
    hd.ellipse((9, 25, 43, 49), fill=rgba("M"))
    hm.ellipse((9, 25, 43, 49), fill=1)
    ears = [[(11, 33), (12, 21), (21, 28)], [(41, 33), (40, 21), (31, 28)]]
    for e in ears:
        hd.polygon(e, fill=rgba("G"))
        hm.polygon(e, fill=1)
    hd.line((12, 30, 14, 25), fill=rgba("D"))
    hd.line((40, 30, 38, 25), fill=rgba("D"))
    for x, t, b in ((20, 27, 38), (23, 25, 42), (26, 24, 44), (29, 25, 42), (32, 27, 38)):
        hd.line((x, t, x, b), fill=rgba("D"))
    hd.ellipse((20, 43, 32, 50), fill=rgba("L"))
    hd.point((26, 49), fill=rgba("N"))
    img.alpha_composite(head)
    edge_all(img, hmask)
    edge_line(img, pm)
    # ears drawn last so they read clearly against the back
    for e in ([(11, 33), (12, 20), (21, 28)], [(41, 33), (40, 20), (31, 28)]):
        d.polygon(e, fill=rgba("M"), outline=rgba("O"))
    d.line((13, 29, 14, 24), fill=rgba("G"))
    d.line((39, 29, 38, 24), fill=rgba("G"))
    for x in (21, 23, 28, 30):
        d.point((x, 52), fill=rgba("M"))
    return outline(img)


def bottom():
    """Looking up from under a glass floor; front faces the bottom of the image."""
    img, d = canvas()
    # tail underside along the back
    d.ellipse((16, 1, 46, 9), fill=rgba("M"))
    for x in (22, 28, 34, 40):
        d.line((x, 1, x + 1, 9), fill=rgba("D"), width=2)
    # head underside (cheeks wider than body)
    d.ellipse((9, 34, 43, 55), fill=rgba("L"))
    d.ellipse((17, 40, 35, 55), fill=rgba("W"))
    # haunches and belly
    d.ellipse((11, 5, 41, 44), fill=rgba("M"))
    d.ellipse((17, 10, 35, 42), fill=rgba("W"))
    d.arc((11, 8, 25, 36), 100, 260, fill=rgba("D"), width=2)
    d.arc((27, 8, 41, 36), -80, 80, fill=rgba("D"), width=2)
    # paw pads: hind paws at the sides, front paws at the front
    for (x0, y0) in ((8, 24), (36, 24), (17, 39), (28, 39)):
        d.ellipse((x0, y0, x0 + 8, y0 + 9), fill=rgba("L"), outline=rgba("O"))
        d.ellipse((x0 + 2, y0 + 4, x0 + 6, y0 + 7), fill=rgba("P"))
        for tx in (x0 + 1, x0 + 3, x0 + 5, x0 + 7):
            d.point((tx, y0 + 2), fill=rgba("P"))
    return outline(img)


def sheet():
    sc = 6
    views = [("正面", front()), ("背面", back()), ("俯視（頭朝下＝面向前方）", top()),
             ("左側", side_left()), ("右側", ImageOps.mirror(side_left())),
             ("仰視（從地板往上看）", bottom())]
    cell_w, cell_h = W * sc + 40, H * sc + 60
    pw = 40 + cell_w * 3
    ph = 100 + cell_h * 2 + 20
    bg = Image.new("RGBA", (pw, ph), (246, 241, 232, 255))
    f = lambda style, size: ImageFont.truetype(subprocess.check_output(
        ["fc-match", "-f", "%{file}", f"Noto Sans CJK TC:style={style}"]).decode(), size)
    title, small = f("Bold", 32), f("Regular", 22)
    dr = ImageDraw.Draw(bg)
    dr.text((40, 28), "林慢慢 六視圖 v0.1（端正坐姿・尾巴藏在身後）", fill=PAL["O"], font=title)
    for i, (name, im) in enumerate(views):
        cx = 40 + (i % 3) * cell_w
        cy = 100 + (i // 3) * cell_h
        dr.rectangle((cx - 6, cy - 6, cx + W * sc + 6, cy + H * sc + 6), outline=(220, 212, 198))
        bg.alpha_composite(im.resize((W * sc, H * sc), Image.NEAREST), (cx, cy))
        dr.text((cx, cy + H * sc + 14), name, fill=PAL["D"], font=small)
        im.save(f"out/view_{i}.png")
    bg.convert("RGB").save("out/林慢慢-六視圖-v0.1.png")


if __name__ == "__main__":
    sheet()

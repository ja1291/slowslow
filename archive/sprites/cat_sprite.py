from PIL import Image, ImageDraw, ImageFont
import subprocess
import os
os.makedirs("out", exist_ok=True)

# 林慢慢 palette (sampled by eye from James's photos: silver classic tabby)
PAL = {
    "O": (43, 45, 51),     # outline
    "D": (70, 73, 82),     # dark stripe
    "G": (128, 131, 139),  # body gray
    "M": (166, 168, 172),  # mid silver
    "L": (204, 204, 202),  # light silver face
    "W": (238, 234, 226),  # cream white muzzle/chest
    "P": (222, 160, 155),  # ear inner pink
    "N": (200, 128, 118),  # nose
    "E": (168, 176, 92),   # olive green eye
    "K": (168, 206, 122),  # collar green
    "k": (118, 160, 86),   # collar dark green
}


def rgba(c):
    return PAL[c] + (255,)


def outline(img, layers=None):
    """Add 1px outer outline around all opaque pixels."""
    w, h = img.size
    px = img.load()
    out = img.copy()
    op = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 0:
                        op[x, y] = rgba("O")
                        break
    return out


def edge_line(img, mask, color="O"):
    """Draw a line on the bottom/side edge of `mask` where it borders other opaque pixels."""
    w, h = img.size
    px = img.load()
    m = mask.load()
    for y in range(h):
        for x in range(w):
            if m[x, y]:
                for dx, dy in ((0, 1), (1, 0), (-1, 0)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and not m[nx, ny] and px[nx, ny][3] > 0:
                        px[x, y] = rgba(color)
                        break


def sitting():
    S = 48
    H = 54
    img = Image.new("RGBA", (S, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # haunches (upright, symmetric)
    d.ellipse((11, 28, 37, 50), fill=rgba("G"))
    # shoulders / upper body, narrower
    d.ellipse((14, 22, 34, 42), fill=rgba("G"))
    # symmetric tabby swirls on haunches
    d.arc((10, 32, 22, 46), 110, 250, fill=rgba("D"), width=2)
    d.arc((13, 36, 19, 43), 110, 250, fill=rgba("D"), width=1)
    d.arc((26, 32, 38, 46), -70, 70, fill=rgba("D"), width=2)
    d.arc((29, 36, 35, 43), -70, 70, fill=rgba("D"), width=1)
    # tail lying along the ground, curling in front of the feet
    d.ellipse((14, 47, 43, 53), fill=rgba("G"))
    for x in (34, 29, 24):
        d.line((x, 47, x - 1, 53), fill=rgba("D"), width=2)
    d.ellipse((13, 48, 18, 53), fill=rgba("D"))
    # chest bib
    d.ellipse((18, 25, 30, 41), fill=rgba("W"))
    d.line((19, 33, 20, 34), fill=rgba("M"))
    d.line((29, 33, 28, 34), fill=rgba("M"))
    # straight front legs side by side, paws together
    body_mask = Image.new("1", (S, H), 0)
    pm = ImageDraw.Draw(body_mask)
    d.rectangle((18, 36, 29, 47), fill=rgba("L"))
    pm.rectangle((18, 36, 29, 47), fill=1)
    for y in (39, 42):
        d.line((19, y, 22, y), fill=rgba("M"))
        d.line((25, y, 28, y), fill=rgba("M"))
    paws = [(17, 45, 24, 51), (23, 45, 30, 51)]

    # head
    head = Image.new("RGBA", (S, H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(head)
    hmask = Image.new("1", (S, H), 0)
    hm = ImageDraw.Draw(hmask)
    ears = [[(9, 14), (12, 2), (20, 9)], [(39, 14), (36, 2), (28, 9)]]
    for e in ears:
        hd.polygon(e, fill=rgba("M"))
        hm.polygon(e, fill=1)
    hd.polygon([(12, 12), (13, 5), (18, 10)], fill=rgba("P"))
    hd.polygon([(36, 12), (35, 5), (30, 10)], fill=rgba("P"))
    hd.ellipse((7, 7, 41, 31), fill=rgba("L"))
    hm.ellipse((7, 7, 41, 31), fill=1)
    # darker crown
    hd.chord((10, 7, 38, 22), 180, 360, fill=rgba("M"))
    # M forehead stripes
    for x, top, bot in ((19, 9, 14), (21, 8, 15), (23, 7, 16), (25, 7, 16), (27, 8, 15), (29, 9, 14)):
        hd.line((x, top, x, bot), fill=rgba("D"))
    # muzzle
    hd.ellipse((17, 19, 31, 30), fill=rgba("W"))
    # cheek stripes
    hd.line((8, 19, 12, 20), fill=rgba("D"))
    hd.line((9, 22, 13, 22), fill=rgba("D"))
    hd.line((40, 19, 36, 20), fill=rgba("D"))
    hd.line((39, 22, 35, 22), fill=rgba("D"))
    # sleepy half-closed eyes: heavy lid + sliver of olive green
    for ex in (13, 29):
        hd.line((ex, 17, ex + 6, 17), fill=rgba("O"))
        hd.point((ex - 1, 18), fill=rgba("O"))
        hd.line((ex + 1, 18, ex + 5, 18), fill=rgba("E"))
        hd.point((ex + 3, 18), fill=rgba("O"))
    # nose & mouth
    hd.line((23, 22, 25, 22), fill=rgba("N"))
    hd.point((24, 23), fill=rgba("N"))
    hd.point((24, 24), fill=rgba("D"))
    hd.point((23, 25), fill=rgba("D"))
    hd.point((25, 25), fill=rgba("D"))
    img.alpha_composite(head)
    edge_line(img, hmask)
    edge_line(img, body_mask)
    # leg split line, then paws drawn on top with their own outline
    d.line((23, 37, 23, 46), fill=rgba("O"))
    for p in paws:
        d.ellipse(p, fill=rgba("L"), outline=rgba("O"))
    for x in (19, 21, 25, 27):
        d.point((x + 1, 49), fill=rgba("M"))
    return outline(img)


def sleeping():
    W, H = 56, 32
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # curled body loaf
    d.ellipse((3, 6, 44, 30), fill=rgba("G"))
    # bullseye swirl
    d.arc((8, 9, 32, 28), 150, 330, fill=rgba("D"), width=2)
    d.arc((13, 13, 27, 25), 150, 330, fill=rgba("D"), width=2)
    d.ellipse((18, 17, 22, 21), fill=rgba("D"))
    d.arc((24, 7, 42, 22), 200, 330, fill=rgba("D"), width=2)
    # tail wrapped along the bottom
    d.ellipse((6, 24, 40, 31), fill=rgba("G"))
    for x in (12, 18, 24, 30):
        d.line((x, 24, x + 1, 31), fill=rgba("D"), width=2)
    # head resting on the right
    head = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(head)
    hmask = Image.new("1", (W, H), 0)
    hm = ImageDraw.Draw(hmask)
    ears = [[(32, 13), (35, 4), (41, 10)], [(50, 14), (53, 6), (46, 9)]]
    for e in ears:
        hd.polygon(e, fill=rgba("M"))
        hm.polygon(e, fill=1)
    hd.polygon([(35, 11), (36, 7), (39, 10)], fill=rgba("P"))
    hd.polygon([(49, 12), (51, 8), (47, 10)], fill=rgba("P"))
    hd.ellipse((31, 8, 54, 29), fill=rgba("L"))
    hm.ellipse((31, 8, 54, 29), fill=1)
    hd.chord((33, 8, 52, 20), 180, 360, fill=rgba("M"))
    for x, t, b in ((40, 10, 14), (42, 9, 15), (44, 10, 14)):
        hd.line((x, t, x, b), fill=rgba("D"))
    hd.ellipse((37, 19, 49, 28), fill=rgba("W"))
    # closed eyes (content curves)
    hd.line((35, 18, 39, 18), fill=rgba("O"))
    hd.point((34, 17), fill=rgba("O"))
    hd.line((45, 18, 49, 18), fill=rgba("O"))
    hd.point((50, 17), fill=rgba("O"))
    hd.line((42, 21, 43, 21), fill=rgba("N"))
    hd.point((42, 22), fill=rgba("D"))
    img.alpha_composite(head)
    edge_line(img, hmask)
    return outline(img)


def palette_strip():
    keys = ["O", "D", "G", "M", "L", "W", "P", "N", "E"]
    img = Image.new("RGBA", (len(keys), 1))
    for i, k in enumerate(keys):
        img.putpixel((i, 0), rgba(k))
    return img, keys


def sheet():
    sc = 8
    a = sitting()
    b = sleeping()
    a.save("out/linmanman_sit_48x54.png")
    b.save("out/linmanman_sleep_56x32.png")
    A = a.resize((a.width * sc, a.height * sc), Image.NEAREST)
    B = b.resize((b.width * sc, b.height * sc), Image.NEAREST)
    pw, ph = 1040, 700
    bg = Image.new("RGBA", (pw, ph), (246, 241, 232, 255))
    font = ImageFont.truetype(subprocess.check_output(["fc-match", "-f", "%{file}", "Noto Sans CJK TC:style=Bold"]).decode(), 30)
    small = ImageFont.truetype(subprocess.check_output(["fc-match", "-f", "%{file}", "Noto Sans CJK TC"]).decode(), 20)
    dr = ImageDraw.Draw(bg)
    dr.text((40, 24), "林慢慢 主角設定稿 v0.4", fill=PAL["O"], font=font)
    bg.alpha_composite(A, (40, 80))
    bg.alpha_composite(B, (470, 200))
    dr.text((40, 525), "端正坐姿（48×54）", fill=PAL["D"], font=small)
    dr.text((470, 470), "睡覺捲成一球（56×32）", fill=PAL["D"], font=small)
    strip, keys = palette_strip()
    for i, k in enumerate(keys):
        x = 40 + i * 64
        dr.rectangle((x, 590, x + 52, 642), fill=PAL[k], outline=PAL["O"])
    dr.text((40, 650), "調色盤：外框／虎斑紋／身體灰／銀／臉／奶白／耳內／鼻／眼", fill=PAL["D"], font=small)
    bg.convert("RGB").save("out/林慢慢-設定稿-v0.4.png")


if __name__ == "__main__":
    sheet()

"""Generate a 1920x600 dark-mode Godavari Arch Bridge schematic for Tableau Background Images."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


WIDTH = 1920
HEIGHT = 600
BG_COLOR = (18, 15, 14)  # #120F0E dark warm charcoal canvas

# Span boundaries (x_start, x_end, crown_y, label) aligned to Nodes_Metadata.csv coordinates:
#   S1: (140, 210) Arch Crown, (185, 340) On deck
#   S2: (260, 340) On deck, (330, 270) Hanger 12, (390, 270) Hanger 18, (430, 340) On deck
#   S5: (610, 195) Arch Crown
#   P8: (820, 410) Pier Cap P8
#   S14: (1150, 195) Arch Crown
#   S20: (1520, 285) Hanger 06
#   P25: (1790, 410) Pier Cap P25
SPANS = [
    (50, 230, 210, "S1"),
    (230, 460, 195, "S2"),
    (460, 512, 212, "S3"),
    (512, 562, 212, "S4"),
    (562, 658, 195, "S5"),
    (658, 738, 212, "S6"),
    (738, 820, 212, "S7"),
    (820, 876, 212, "S8"),
    (876, 932, 212, "S9"),
    (932, 988, 212, "S10"),
    (988, 1044, 212, "S11"),
    (1044, 1100, 212, "S12"),
    (1100, 1200, 195, "S14"),
    (1200, 1265, 212, "S15"),
    (1265, 1330, 212, "S16"),
    (1330, 1395, 212, "S17"),
    (1395, 1465, 212, "S19"),
    (1465, 1575, 195, "S20"),
    (1575, 1645, 212, "S21"),
    (1645, 1718, 212, "S22"),
    (1718, 1790, 212, "S24"),
    (1790, 1875, 212, "S25"),
]

DECK_Y = 340
WATER_Y = 465


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in ("arial.ttf", "segoeui.ttf", "consola.ttf"):
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default()


def arch_y(x: float, x0: float, x1: float, crown_y: float) -> float:
    mid = 0.5 * (x0 + x1)
    half = 0.5 * (x1 - x0)
    t = (x - mid) / half
    return crown_y + (DECK_Y - crown_y) * (t * t)


def draw_bridge(output_path: Path) -> None:
    img = Image.new("RGB", (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle engineering grid
    for gx in range(0, WIDTH, 80):
        draw.line([(gx, 0), (gx, HEIGHT)], fill=(255, 255, 255, 9), width=1)
    for gy in range(0, HEIGHT, 60):
        draw.line([(0, gy), (WIDTH, gy)], fill=(255, 255, 255, 9), width=1)

    # Godavari river water band
    for y in range(WATER_Y, HEIGHT):
        alpha = int(38 + 55 * (y - WATER_Y) / (HEIGHT - WATER_Y))
        draw.line([(0, y), (WIDTH, y)], fill=(30, 58, 110, alpha), width=1)
    draw.line([(0, WATER_Y), (WIDTH, WATER_Y)], fill=(56, 189, 248, 70), width=2)

    # Subtle water ripples
    for rx, ry, rw in [(120, 495, 90), (410, 520, 110), (740, 500, 130), (1440, 498, 100), (1710, 525, 95)]:
        draw.line([(rx, ry), (rx + rw, ry)], fill=(125, 211, 252, 40), width=2)

    # Mid-channel Godavari river island (under Spans 11-16, matching satellite map)
    draw.pieslice([915, 438, 1305, 560], start=180, end=360, fill=(68, 56, 42, 235), outline=(146, 115, 82, 160), width=2)
    draw.pieslice([945, 444, 1275, 535], start=180, end=360, fill=(34, 84, 52, 200))
    draw.line([(915, 468), (1305, 468)], fill=(56, 189, 248, 85), width=2)

    # Piers & Pier Caps (drawn behind deck)
    pier_xs = sorted({s[0] for s in SPANS} | {s[1] for s in SPANS})
    for px in pier_xs:
        is_monitored_pier = px in (820, 1790)
        cap_color = (94, 106, 138, 235) if is_monitored_pier else (63, 70, 94, 210)
        shaft_color = (47, 52, 72, 220)
        # Pier shaft down into river
        draw.rectangle([px - 9, DECK_Y + 6, px + 9, 535], fill=shaft_color)
        # Pier cap centered around y = 410 for TL-188201 (820,410) & TL-188209 (1790,410)
        draw.rounded_rectangle([px - 18, 396, px + 18, 424], radius=4, fill=cap_color, outline=(148, 163, 184, 120), width=1)
        # Bearing pedestal under deck
        draw.rectangle([px - 12, DECK_Y + 6, px + 12, 396], fill=(68, 76, 102, 220))

    # Bowstring arches & vertical hangers
    for x0, x1, crown_y, _label in SPANS:
        span_w = x1 - x0
        # Vertical hangers
        if x0 == 230 and x1 == 460:
            # Ensure hangers pass directly through VM-177541 (330, 270) and VM-177765 (390, 270)
            hanger_xs = [255, 280, 305, 330, 355, 390, 415, 440]
        elif x0 == 1465 and x1 == 1575:
            # Ensure hanger passes directly through LS-199210 (1520, 285)
            hanger_xs = [1485, 1502, 1520, 1538, 1555]
        else:
            steps = 7 if span_w >= 85 else 5
            hanger_xs = [x0 + span_w * i / (steps + 1) for i in range(1, steps + 1)]

        for hx in hanger_xs:
            hy = arch_y(hx, x0, x1, crown_y)
            draw.line([(hx, hy + 2), (hx, DECK_Y - 4)], fill=(249, 115, 22, 120), width=2)

        # Twin arch ribs (back + front glow in vivid orange)
        pts_outer = []
        pts_inner = []
        for i in range(41):
            px = x0 + span_w * i / 40.0
            py = arch_y(px, x0, x1, crown_y)
            pts_outer.append((px, py - 2))
            pts_inner.append((px, py + 2))
        draw.line(pts_outer, fill=(249, 115, 22, 125), width=6)
        draw.line(pts_inner, fill=(253, 186, 116, 235), width=3)

    # Continuous railway deck girder centered at y = 340
    draw.rectangle([25, DECK_Y - 6, WIDTH - 25, DECK_Y + 6], fill=(54, 46, 42, 245))
    draw.line([(25, DECK_Y - 6), (WIDTH - 25, DECK_Y - 6)], fill=(251, 146, 60, 210), width=2)
    draw.line([(25, DECK_Y + 6), (WIDTH - 25, DECK_Y + 6)], fill=(120, 113, 108, 180), width=2)
    # Subtle rail sleepers
    for tx in range(35, WIDTH - 35, 14):
        draw.line([(tx, DECK_Y - 2), (tx + 6, DECK_Y - 2)], fill=(226, 232, 240, 75), width=2)

    # Labels
    title_font = load_font(18)
    label_font = load_font(13)
    small_font = load_font(11)

    draw.text((36, 24), "GODAVARI ARCH BRIDGE  |  SHM DIGITAL TWIN (28 TWIN PRESTRESSED BOWSTRING ARCHES)", fill=(226, 232, 240, 210), font=title_font)
    draw.text((36, 50), "Mercuro Cloud Telemetry Overlay  •  Coordinate Frame: 1920 × 600 px", fill=(148, 163, 184, 170), font=label_font)

    for x0, x1, _crown_y, label in SPANS:
        if label in ("S1", "S2", "S5", "S14", "S20", "S25"):
            draw.text((0.5 * (x0 + x1) - 10, 355), label, fill=(196, 181, 253, 180), font=small_font)
    draw.text((806, 430), "Pier P8", fill=(148, 163, 184, 195), font=small_font)
    draw.text((1062, 474), "Mid-River Island", fill=(217, 249, 157, 200), font=small_font)
    draw.text((1772, 430), "Pier P25", fill=(148, 163, 184, 195), font=small_font)

    img.save(output_path, format="PNG")


if __name__ == "__main__":
    out = Path(__file__).with_name("godavari_bridge_bg.png")
    draw_bridge(out)
    print(f"Saved {out} ({WIDTH}x{HEIGHT})")

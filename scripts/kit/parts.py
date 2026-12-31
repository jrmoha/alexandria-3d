"""The first ten parts. Sizes, and which photo each is based on, are in docs/reference/kit.md.

Every part is a function that takes `fine`: True for the detailed version, False for the simple one.
Origin: the middle of the part, on the wall. Up = 0 is the balcony floor, or the bottom of everything else.
"""
import math

from shape import FIXED, GLASS, PAINT, Shape, circle, link

PAINTED = (PAINT, '#ffffff')
SHADED = (PAINT, '#9a9a9a')
# The simple version of slats: as dark as the detailed ones look from far away.
FLAT = (PAINT, '#dedede')
GRILLE = (FIXED, '#6b6d6d')
IRON = (FIXED, '#2b2f2e')
# Old plaster. The app draws the stains and the rust on it.
UNDERSIDE = (FIXED, '#a79c88')
DARK = (FIXED, '#1d1f20')
STEEL = (FIXED, '#8d9092')
PLASTIC = (FIXED, '#d9d9d2')
BRASS = (FIXED, '#9a7b3c')
SIGN = (FIXED, '#dcd9cf')
PANE = (GLASS, '#3f4d54')


def bracket(s, x, top, width, high, deep, look, fine):
    """A scroll bracket: wide at the top, with a small roll at the foot."""
    if not fine:
        s.along_x([(0, top), (deep, top), (deep, top - high * 0.3), (deep * 0.35, top - high), (0, top - high)], x - width / 2, x + width / 2, look)
        return
    curve = [(1, 0), (1, -0.18), (0.93, -0.3), (0.74, -0.42), (0.52, -0.52), (0.4, -0.64), (0.36, -0.78), (0.42, -0.88), (0.36, -0.98), (0.2, -1), (0, -1), (0, 0)]
    s.along_x([(o * deep, top + u * high) for o, u in curve], x - width / 2, x + width / 2, look)
    for o, u, r in ((0.78, -0.2, 0.17), (0.25, -0.86, 0.12)):
        roll = [(o * deep + r * deep * math.cos(i * math.tau / 10), top + u * high + r * deep * math.sin(i * math.tau / 10)) for i in range(10)]
        s.along_x(roll, x - width / 2 - 0.015, x + width / 2 + 0.015, look)


def steps(s, x, bottom, layers, look):
    """Ledges on top of each other, each (half width, height, depth)."""
    for half, high, deep in layers:
        s.box(x - half, x + half, bottom, bottom + high, 0, deep, look)
        bottom += high


# 1. Long iron balcony

RAIL = 0.95


def railing(s, length, fine):
    """Along x from 0, at out = 0."""
    s.box(0, length, RAIL - 0.04, RAIL, -0.025, 0.025, IRON)
    for up in (0.05, 0.2, 0.76):
        s.box(0, length, up - 0.01, up + 0.01, -0.01, 0.01, IRON)
    count = max(1, round(length / 0.16))
    pitch = length / count
    if fine:
        for i in range(count):
            x = (i + 0.5) * pitch
            s.wire(circle(x, 0.125, 0.062, 8), 0, 0.008, IRON)
            s.wire(link(x, 0.21, 0.75, pitch * 0.42, 2), 0, 0.009, IRON)
            s.wire(circle(x, 0.835, 0.062, 8), 0, 0.008, IRON)
    else:
        for i in range(count):
            x = (i + 0.5) * pitch
            s.box(x - 0.012, x + 0.012, 0.05, RAIL - 0.04, -0.008, 0.008, IRON)
    posts = max(1, round(length / 2))
    for i in range(posts + 1):
        x = min(length - 0.015, max(0.015, i * length / posts))
        s.box(x - 0.015, x + 0.015, 0, RAIL - 0.04, -0.015, 0.015, IRON)


# Where the brackets are, from one end (0) to the other (1).
LONG = (0.024, 0.1, 0.25, 0.41, 0.59, 0.75, 0.9, 0.976)
SHORT = (0.027, 0.216, 0.405, 0.595, 0.784, 0.973)
SINGLE = (0.07, 0.5, 0.93)


def iron_balcony(width, brackets, edges=0.012):
    def make(fine):
        s = Shape(bevel=edges if fine else 0)
        deep, half = 1.0, width / 2
        s.box(-half, half, -0.1, 0, 0, deep, PAINTED)
        s.box(-half + 0.05, half - 0.05, -0.15, -0.1, 0, deep - 0.05, UNDERSIDE)
        for x in ((t - 0.5) * width for t in brackets):
            foot = [(0, -0.15), (deep - 0.08, -0.15), (deep - 0.08, -0.33), (0.5, -0.42), (0.18, -0.75), (0, -0.75)] if fine else \
                [(0, -0.15), (deep - 0.08, -0.15), (deep - 0.08, -0.33), (0.18, -0.75), (0, -0.75)]
            s.along_x(foot, x - 0.09, x + 0.09, PAINTED)
        edge = deep - 0.05
        s.place = lambda a, up, out: (a - half + 0.05, up, edge + out)
        railing(s, width - 0.1, fine)
        for side in (-1, 1):
            s.place = lambda a, up, out, side=side: (side * (half - 0.05) + out, up, a)
            railing(s, edge, fine)
        return s
    return make


# 2. Curved stone balcony

def front_curve(half, deep_side, deep_middle, count):
    return [(x, deep_side + (deep_middle - deep_side) * (1 - (x / half) ** 2)) for x in (-half + 2 * half * i / count for i in range(count + 1))]


def baluster(s, x, out, fine):
    # With 12 sides the upright edges are too flat to be beveled, which keeps the file small.
    if fine:
        s.turned(x, out, [(0.05, 0.09), (0.05, 0.13), (0.032, 0.16), (0.055, 0.25), (0.058, 0.32), (0.034, 0.5), (0.028, 0.58), (0.044, 0.62), (0.03, 0.65), (0.05, 0.69), (0.05, 0.73)], 12, PAINTED)
    else:
        s.turned(x, out, [(0.05, 0.09), (0.055, 0.3), (0.03, 0.55), (0.05, 0.73)], 5, PAINTED)


def straight_stone_balcony(fine):
    """3 m wide, with a square post at each corner."""
    s = Shape(bevel=0.01 if fine else 0)
    half, deep = 1.5, 0.85
    s.box(-half - 0.05, half + 0.05, -0.05, 0, 0, deep + 0.05, PAINTED)
    s.box(-half, half, -0.12, -0.05, 0, deep, SHADED)
    edge = deep - 0.08
    rails = ((0, 0.09, 0.07), (0.73, 0.77, 0.075), (0.77, 0.85, 0.11)) if fine else ((0, 0.09, 0.07), (0.73, 0.85, 0.1))
    for up0, up1, thick in rails:
        s.box(-half + 0.16, half - 0.16, up0, up1, edge - thick, edge + thick, PAINTED)
        for side in (-1, 1):
            middle = side * (half - 0.08)
            s.box(middle - thick, middle + thick, up0, up1, 0, edge - 0.08, PAINTED)
    for side in (-1, 1):
        middle = side * (half - 0.08)
        s.box(middle - 0.08, middle + 0.08, 0, 0.85, edge - 0.08, edge + 0.08, PAINTED)
        s.box(middle - 0.12, middle + 0.12, 0.85, 0.91, edge - 0.12, edge + 0.12, PAINTED)
        for out in (0.13, 0.33, 0.53):
            baluster(s, middle, out, fine)
    for i in range(13):
        baluster(s, (i - 6) * 0.2, edge, fine)
    for x in (-1.15, 0, 1.15):
        bracket(s, x, -0.12, 0.2, 0.45, 0.6, PAINTED, fine)
    return s


def stone_balcony(fine):
    s = Shape(bevel=0.01 if fine else 0)
    pieces = 14 if fine else 5

    def plate(grow, up0, up1, look):
        half = 0.85 + grow
        s.along_up([(-half, 0), *front_curve(half, 0.36 + grow, 0.6 + grow, pieces), (half, 0)], up0, up1, look)

    def band(grow, width, up0, up1):
        """A rail that follows the front and both sides, `grow` past the edge."""
        half = 0.85 + grow
        outer = [(-half, 0), *front_curve(half, 0.36 + grow, 0.6 + grow, pieces), (half, 0)]
        half, back = half - width, grow - width
        inner = [(-half, 0), *front_curve(half, 0.36 + back, 0.6 + back, pieces), (half, 0)]
        s.along_up([*outer, *reversed(inner)], up0, up1, PAINTED)

    plate(0.05, -0.05, 0, PAINTED)
    plate(0.0, -0.12, -0.05, SHADED)
    band(0, 0.14, 0, 0.09)
    for grow, width, up0, up1 in ((0, 0.15, 0.73, 0.765), (0.025, 0.2, 0.765, 0.8), (0.045, 0.24, 0.8, 0.85)) if fine else ((0.03, 0.21, 0.73, 0.85),):
        band(grow, width, up0, up1)
    spots = [(x, o - 0.075) for x, o in front_curve(0.77, 0.38, 0.6, 9)] + [(side * 0.78, 0.14) for side in (-1, 1)]
    for x, out in spots:
        baluster(s, x, out, fine)
    for x in (-0.55, 0.55):
        bracket(s, x, -0.12, 0.2, 0.45, 0.42, PAINTED, fine)
        if fine:  # a leaf on the front of the bracket
            for turn, size in ((-0.05, 0.8), (0, 1), (0.05, 0.8)):
                s.along_x([(0.4, -0.18), (0.45, -0.24), (0.42, -0.3), (0.31, -0.3 - 0.07 * size), (0.29, -0.3)], x + turn - 0.02, x + turn + 0.02, PAINTED)
    return s


# 3. Pair of slatted shutters, for an opening of 1.25 x 2.2

OPENING, TALL = 1.25, 2.2


def leaf(s, hinge, out, width, angle, fine):
    """One leaf that turns around its hinge. At angle 0 it runs along +x, and at 90 straight out from the wall."""
    c, d = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    s.place = lambda a, up, o: (hinge + a * c - o * d, up, out + a * d + o * c)
    stile, thick = min(0.075, width * 0.17), 0.025
    # The slats shed rain when the leaf is closed, whichever side the hinge is on.
    front = 1 if hinge < 0 else -1
    fields = ((0.12, 0.88), (0.98, TALL - 0.09))
    if fine:
        for a in (0, width - stile):
            s.box(a, a + stile, 0, TALL, -thick, thick, PAINTED)
        for low, high in ((0, 0.12), (0.88, 0.98), (TALL - 0.09, TALL)):
            s.box(stile, width - stile, low, high, -thick, thick, PAINTED)
        for low, high in fields:
            count = round((high - low) / 0.075)
            pitch = (high - low) / count
            for i in range(count):
                up = low + i * pitch
                tilt = [(-0.017, up + pitch * 1.05), (-0.009, up + pitch * 1.18), (0.02, up + 0.012), (0.012, up)]
                s.add([(x, u, o) for x in (stile, width - stile) for o, u in ((front * o, u) for o, u in tilt)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [0, 1, 2, 3], [4, 5, 6, 7]], PAINTED)
    else:
        s.box(0.01, width - 0.01, 0.01, TALL - 0.01, -thick + 0.012, thick - 0.012, FLAT)
        for a in (0, width - stile):
            s.box(a, a + stile, 0, TALL, -thick, thick, PAINTED)
        for low, high in ((0, 0.12), (0.88, 0.98), (TALL - 0.09, TALL)):
            s.box(stile, width - stile, low, high, -thick, thick, PAINTED)
    s.place = lambda x, up, o: (x, up, o)


def shutters(left, right):
    def make(fine):
        s = Shape()
        for side, is_open in ((-1, left), (1, right)):
            angle = 168 if is_open else 0
            leaf(s, side * OPENING / 2, 0.05, OPENING / 2 - 0.004, angle if side < 0 else 180 - angle, fine)
        return s
    return make


def folding(is_open):
    def make(fine):
        s = Shape()
        width = OPENING / 4 - 0.004
        for side in (-1, 1):
            if is_open:  # both halves fold together and stand out from the wall
                leaf(s, side * (OPENING / 2 + 0.03), 0.02, width, 90, fine)
                leaf(s, side * (OPENING / 2 - 0.03), 0.02, width, 90, fine)
            else:
                leaf(s, side * OPENING / 2, 0.05, width, 0 if side < 0 else 180, fine)
                leaf(s, side * OPENING / 4, 0.05, width, 0 if side < 0 else 180, fine)
        return s
    return make


# 4 to 6. Window heads. Up = 0 is where the opening ends.

def arc(half, rise, base, count):
    """The upper part of a flat ellipse, from right to left."""
    return [(half * math.cos(i * math.pi / count), base + rise * math.sin(i * math.pi / count)) for i in range(count + 1)]


def arch_head(fine):
    s = Shape(bevel=0.008 if fine else 0)
    count = 16 if fine else 10
    for x in (-0.82, 0.82):
        bracket(s, x, 0.38, 0.17, 0.4, 0.2, PAINTED, fine)
    s.box(-0.72, 0.72, 0.02, 0.38, 0, 0.03, PAINTED)
    steps(s, 0, 0.38, ((0.93, 0.06, 0.2), (1.0, 0.06, 0.25)), PAINTED)
    s.along_out(arc(0.88, 0.46, 0.49, count), 0, 0.05, PAINTED)
    bands = ((0.84, 0.44, 0.92, 0.53, 0.18), (0.92, 0.53, 1.0, 0.61, 0.25)) if fine else ((0.84, 0.44, 1.0, 0.61, 0.25),)
    for half0, rise0, half1, rise1, deep in bands:
        inner, outer = arc(half0, rise0, 0.49, count), arc(half1, rise1, 0.49, count)
        s.along_out([*outer, *reversed(inner)], 0, deep, PAINTED)
    return s


def flat_head(fine):
    s = Shape(bevel=0.008 if fine else 0)
    for x in (-0.74, 0.74):
        bracket(s, x, 0.4, 0.15, 0.4, 0.17, PAINTED, fine)
    s.box(-0.65, 0.65, 0.05, 0.4, 0, 0.03, PAINTED)
    layers = ((0.82, 0.05, 0.12), (0.84, 0.04, 0.17), (0.88, 0.07, 0.23), (0.9, 0.04, 0.25)) if fine else ((0.84, 0.09, 0.17), (0.9, 0.11, 0.25))
    steps(s, 0, 0.4, layers, PAINTED)
    return s


def triangle_head(fine):
    s = Shape(bevel=0.008 if fine else 0)
    steps(s, 0, 0, ((0.84, 0.05, 0.12), (0.89, 0.05, 0.19), (0.95, 0.05, 0.25)) if fine else ((0.86, 0.07, 0.15), (0.95, 0.08, 0.25)), PAINTED)
    s.along_out([(-0.75, 0.15), (0.75, 0.15), (0, 0.47)], 0, 0.06, PAINTED)
    bands = ((0.95, 0.6, 0.82, 0.52, 0.25), (0.82, 0.52, 0.68, 0.43, 0.17)) if fine else ((0.95, 0.6, 0.7, 0.45, 0.25),)
    for half1, top1, half0, top0, deep in bands:
        s.along_out([(-half1, 0.15), (0, top1), (half1, 0.15), (half0, 0.15), (0, top0), (-half0, 0.15)], 0, deep, PAINTED)
    return s


# 7. Cornice, 1 m long. The ends are flat, so pieces fit side by side.

def cornice(blocks):
    def make(fine):
        s = Shape()
        outline = [(0, 0), (0.07, 0), (0.07, 0.07), (0.1, 0.09), (0.12, 0.13), (0.17, 0.15), (0.17, 0.27), (0.38, 0.27), (0.38, 0.36), (0.41, 0.37), (0.43, 0.41), (0.48, 0.44), (0.5, 0.44), (0.5, 0.5), (0, 0.5)] \
            if fine else [(0, 0), (0.07, 0), (0.17, 0.15), (0.17, 0.27), (0.38, 0.27), (0.38, 0.36), (0.5, 0.44), (0.5, 0.5), (0, 0.5)]
        s.along_x(outline, -0.5, 0.5, PAINTED)
        if blocks:
            for x in ((i + 0.5) / 8 - 0.5 for i in range(8)):
                side = [(0.17, 0.27), (0.35, 0.27), (0.35, 0.21), (0.31, 0.18), (0.24, 0.165), (0.17, 0.16)] if fine else [(0.17, 0.27), (0.35, 0.27), (0.35, 0.19), (0.17, 0.16)]
                s.along_x(side, x - 0.032, x + 0.032, PAINTED)
        return s
    return make


# 8. Entrance door. No photo shows one clearly, so this is a plain one.

def door(fine):
    s = Shape(bevel=0.006 if fine else 0)
    half, high, light = 0.8, 2.8, 2.2
    for x0, x1, up0, up1 in ((-half, -half + 0.09, 0, high), (half - 0.09, half, 0, high), (-half + 0.09, half - 0.09, high - 0.09, high), (-half + 0.09, half - 0.09, light - 0.04, light + 0.04)):
        s.box(x0, x1, up0, up1, 0, 0.1, PAINTED)
    s.box(-half + 0.09, half - 0.09, light + 0.04, high - 0.09, 0.02, 0.035, PANE)
    if fine:
        for x in (-0.355, 0, 0.355):
            s.box(x - 0.015, x + 0.015, light + 0.04, high - 0.09, 0.035, 0.06, PAINTED)
    for side in (-1, 1):
        a, b = sorted((side * 0.006, side * (half - 0.09)))
        s.box(a, b, 0.02, light - 0.04, 0.02, 0.06, PAINTED)
        for low, tall in ((0.16, 0.62), (0.92, 1.1)):
            s.box(a + 0.09, b - 0.09, low, low + tall, 0.05, 0.068, SHADED)
            s.box(a + 0.14, b - 0.14, low + 0.05, low + tall - 0.05, 0.05, 0.085, PAINTED)
        if fine:
            s.turned(side * 0.06, 0.1, [(0.012, 0.95), (0.018, 1.0), (0.012, 1.05), (0.018, 1.1), (0.012, 1.15)], 8, BRASS)
            s.box(side * 0.06 - 0.02, side * 0.06 + 0.02, 0.9, 1.2, 0.06, 0.07, BRASS)
    s.box(-half - 0.01, half + 0.01, 0, 0.02, 0, 0.12, STEEL)
    return s


# 9. Shopfront with a roller door

def shopfront(width, is_open, sign=True):
    def make(fine):
        s = Shape()
        half, high = width / 2, 2.6
        for side in (-1, 1):
            a, b = sorted((side * half, side * (half + 0.08)))
            s.box(a, b, 0, high, 0, 0.12, STEEL)
        # The sign's box. The map puts the name on it.
        if sign:
            s.box(-half - 0.08, half + 0.08, high, high + 1.0, 0, 0.25, SIGN)
        else:  # only the box that the door rolls into
            s.box(-half - 0.08, half + 0.08, high, high + 0.32, 0, 0.24, STEEL)
        if fine and sign:
            for low, top in ((high - 0.015, high + 0.05), (high + 0.95, high + 1.015)):
                s.box(-half - 0.1, half + 0.1, low, top, 0, 0.27, STEEL)
        low = high - 0.28 if is_open else 0.05
        count = max(1, round((high - low) / 0.08))
        pitch = (high - low) / count
        if fine:
            face = [(o, low + (i + t) * pitch) for i in range(count) for t, o in ((0, 0.03), (0.12, 0.05), (0.5, 0.062), (0.88, 0.05))]
            s.along_x([(0.01, low), *face, (0.03, high), (0.01, high)], -half, half, PAINTED)
        else:
            s.box(-half, half, low, high, 0.01, 0.055, PAINTED)
        s.box(-half, half, low - 0.05, low, 0.01, 0.07, STEEL)
        if is_open:
            top, sill, split = low - 0.05, 0.4, half - 0.85
            s.box(-half, split, 0, sill, 0, 0.035, SIGN)
            s.box(-half, half, sill if split > -half else 0, top, 0.005, 0.015, PANE)
            s.box(split, half, 0.02, sill, 0.005, 0.015, PANE)
            bars = [-half + 0.025, split, half - 0.025] + ([-half + (split + half) * k / 2 for k in (1,)] if width > 2.5 else [])
            for x in bars:
                s.box(x - 0.025, x + 0.025, 0, top, 0.0, 0.05, STEEL)
            for up in (sill, top - 0.025):
                s.box(-half, half, up - 0.025, up + 0.025, 0.0, 0.045, STEEL)
            s.box(split, half, 0, 0.08, 0.0, 0.05, STEEL)
            if fine:
                s.box(split + 0.07, split + 0.1, 0.9, 1.3, 0.05, 0.09, BRASS)
        return s
    return make


# 10. Air conditioners

def outdoor_unit(fine):
    s = Shape(bevel=0.012 if fine else 0)
    s.box(-0.4, 0.4, 0.05, 0.65, 0.05, 0.35, PLASTIC)
    x, up, r = -0.12, 0.35, 0.24
    s.along_out(circle(x, up, r, 20 if fine else 16), 0.34, 0.362 if fine else 0.375, DARK if fine else GRILLE)
    if fine:
        for size in (0.24, 0.19, 0.14, 0.09):
            s.wire(circle(x, up, size, 16), 0.37, 0.005, PLASTIC)
        for i in range(8):
            c, d = math.cos(i * math.tau / 8), math.sin(i * math.tau / 8)
            s.along_out([(x + c * a - d * b, up + d * a + c * b) for a, b in ((0.04, -0.004), (0.24, -0.004), (0.24, 0.004), (0.04, 0.004))], 0.366, 0.372, PLASTIC)
        s.along_out(circle(x, up, 0.045, 10), 0.35, 0.38, PLASTIC)
        for i in range(6):
            s.box(0.2, 0.36, 0.14 + i * 0.07, 0.155 + i * 0.07, 0.34, 0.36, STEEL)
    for side in (-0.3, 0.3):
        s.box(side - 0.02, side + 0.02, 0.01, 0.05, 0, 0.4, STEEL)
        s.along_x([(0, 0.01), (0.03, 0.01), (0.03, -0.2), (0, -0.25)], side - 0.02, side + 0.02, STEEL)
        if fine:
            s.along_x([(0.02, -0.2), (0.33, 0.01), (0.36, 0.01), (0.02, -0.225)], side - 0.012, side + 0.012, STEEL)
    return s


def window_unit(fine):
    s = Shape(bevel=0.008 if fine else 0)
    s.box(-0.325, 0.325, 0, 0.45, 0, 0.5, PLASTIC)
    s.box(-0.28, 0.28, 0.05, 0.4, 0.49, 0.512 if fine else 0.525, DARK if fine else GRILLE)
    if fine:
        for i in range(9):
            x = -0.28 + 0.56 * i / 8
            s.box(x - 0.008, x + 0.008, 0.05, 0.4, 0.5, 0.525, STEEL)
        for side in (-1, 1):
            for i in range(5):
                a, b = sorted((side * 0.315, side * 0.335))
                s.box(a, b, 0.1 + i * 0.06, 0.12 + i * 0.06, 0.2, 0.44, DARK)
    for side in (-0.25, 0.25):
        s.box(side - 0.015, side + 0.015, -0.03, 0, 0, 0.45, STEEL)
    return s


# File: the paint it is shown with in the picture, and its kinds.
KIT = {
    'iron-balcony': ('#d2cbbd', {
        'long': iron_balcony(9.6, LONG), 'short': iron_balcony(7.5, SHORT),
        # Fits one window of the map. Sharp edges keep the file small.
        'single': iron_balcony(2.8, SINGLE, 0),
    }),
    'stone-balcony': ('#b9ab90', {'curved': stone_balcony, 'straight': straight_stone_balcony}),
    'shutters': ('#566b66', {
        'closed': shutters(False, False), 'half-open': shutters(True, False), 'open': shutters(True, True),
        'folding-closed': folding(False), 'folding-open': folding(True),
    }),
    'arch-head': ('#d2cbbd', {'plain': arch_head}),
    'flat-head': ('#d2cbbd', {'plain': flat_head}),
    'triangle-head': ('#d2cbbd', {'plain': triangle_head}),
    'cornice': ('#d2cbbd', {'plain': cornice(False), 'blocks': cornice(True)}),
    'door': ('#6b4a33', {'plain': door}),
    'shopfront': ('#605d58', {
        'closed': shopfront(1.8, False), 'open': shopfront(1.8, True), 'wide-closed': shopfront(3.5, False), 'wide-open': shopfront(3.5, True),
        'no-sign': shopfront(3.5, False, sign=False),
    }),
    'air-conditioner': ('#ffffff', {'outdoor': outdoor_unit, 'window': window_unit}),
}

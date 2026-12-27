"""Hand lettering for the ice flower, sampled into grains of light."""

import numpy as np


# Each stroke starts with a pen position, then two controls and an endpoint
# per cubic Bezier. Coordinates are relative to the baseline, with y down.
CAP_L = [
    (-20, -55, -31, -24, 47, -57, 44, -91,
     42, -113, 10, -94, 10, -53, 10, -17, 9, 4, -13, 4,
     -31, 4, -25, -14, -4, -9, 20, -4, 35, 14, 49, -10),
]
LOWER_Y = [
    (-7, -10, 0, -21, 0, -57, 0, -33, 0, -14, -5, 1, 7, 0,
     19, -1, 30, -30, 30, -42),
    (30, -42, 30, -9, 33, 57, 8, 57, -10, 57, -4, 34, 18, 21,
     40, 8, 47, -15, 56, -34),
]
LOWER_N = [
    (0, -34, 7, -48, 7, -42, 7, -26, 7, -15, 6, -6, 6, 0),
    (6, 0, 8, -15, 21, -43, 32, -43, 46, -43, 24, 0, 42, 0,
     50, 0, 57, -15, 65, -34),
]
CAP_B = [
    (4, -83, 3, -49, 5, -17, -1, 0),
    (-22, -54, -50, -93, 49, -117, 52, -80, 54, -60, 24, -45, 10, -46,
     -4, -48, 57, -60, 58, -29, 59, 4, -17, 18, -17, -5,
     -17, -12, -10, -14, -7, -12),
]
LOWER_O = [
    (25, -42, 5, -51, -9, -5, 10, 0, 29, 5, 42, -44, 25, -42,
     14, -41, 26, -17, 48, -32),
]
LOWER_UL = [
    (0, -42, 1, -23, -6, 0, 7, 0, 19, 0, 31, -34, 31, -43),
    (31, -43, 31, -24, 26, 0, 38, 0, 50, 0, 74, -60, 74, -82,
     74, -111, 55, -82, 55, -39, 55, 0, 68, 13, 85, -16),
]
LOWER_S = [
    (-5, -32, 6, -39, 9, -54, 5, -50, -4, -40, 24, -23, 23, -12,
     22, 3, -9, 7, -8, -9, -7, -21, 14, 24, 54, -13),
]

NAME = [(0, CAP_L), (56, LOWER_Y), (112, LOWER_N), (177, LOWER_N),
        (305, CAP_B), (377, LOWER_O), (428, LOWER_UL), (512, LOWER_O), (565, LOWER_S)]


def lettering():
    """Return (x, y, pen width, arrival) at even distances along each stroke."""
    strokes = []
    t = np.linspace(0, 1, 80)
    basis = np.stack([(1-t)**3, 3*t*(1-t)**2, 3*t*t*(1-t), t**3], axis=1)
    for x, glyph in NAME:
        for stroke in glyph:
            p = np.reshape(stroke, (-1, 2))
            line = np.concatenate([basis @ p[i:i+4] for i in range(0, len(p)-1, 3)])
            # Lean the letters to the right and give downstrokes more weight.
            line[:, 0] += x - .38 * line[:, 1]
            line = (line - (300, 0)) * 1.32 + (540, 1630)
            d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
            steps = np.arange(0, d[-1], .65)
            px, py = (np.interp(steps, d, v) for v in line.T)
            pressure = np.clip(np.gradient(py, steps), 0, 1)
            strokes.append(np.column_stack([px, py, 5.5 + 10 * pressure**2]))
    name = np.concatenate(strokes)
    name = np.column_stack([name, np.linspace(.12, 1, len(name))])

    # Small capitals and two tapered lines above the script.
    header = []

    def rule(x, y, end_x, end_y, taper=False):
        k = np.linspace(0, 1, int(np.hypot(end_x-x, end_y-y) / .65))
        size = 5 - 3 * k if taper else 6
        header.append(np.column_stack([540 + x + k*(end_x-x), 1446 + y + k*(end_y-y),
                                       np.broadcast_to(size, k.shape)]))

    rule(-43, 12, -43, -12)
    rule(-43, -12, -28, -12)
    rule(-43, -1, -31, -1)
    a = np.linspace(0, 2*np.pi, 112)
    header.append(np.column_stack([540 + 11*np.cos(a), 1446 + 12*np.sin(a), np.full_like(a, 6)]))
    rule(29, 12, 29, -12)
    rule(29, -12, 37, -12)
    a = np.linspace(-np.pi/2, np.pi/2, 32)
    header.append(np.column_stack([577 + 7*np.cos(a), 1441 + 7*np.sin(a), np.full_like(a, 6)]))
    rule(37, 2, 29, 2)
    rule(36, 2, 45, 12)
    for side in (-1, 1):
        rule(side*72, 0, side*185, 0, taper=True)
    caps = np.concatenate(header)
    return np.vstack([np.column_stack([caps, np.zeros(len(caps))]), name]).astype("f4")

#!/usr/bin/env python3
"""Draws the made-up art for Eye Magic's and Progress's tests: an invented title, The Night Ferry. Nothing here is the author's.
Run it only to change the art; the pictures it made are kept in made-up/. Needs numpy and opencv."""
import os, subprocess, cv2, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'made-up'); W, H = 1024, 1536
AA = cv2.LINE_AA
def base(top, bot):
    k = np.linspace(0, 1, H)[:, None, None]; a = np.array(top[::-1]) * (1 - k) + np.array(bot[::-1]) * k
    return np.repeat(np.round(a / 6) * 6, W, 1).astype(np.uint8)
def poly(im, pts, c): cv2.fillPoly(im, [np.array(pts, np.int32)], c, AA)
def save(n, im): cv2.imwrite(os.path.join(D, n), im, [cv2.IMWRITE_PNG_COMPRESSION, 9])
def dock():
    im = base((18, 26, 52), (44, 66, 92)); cv2.circle(im, (800, 240), 90, (200, 228, 240), -1, AA)
    for x in range(40, W, 190): cv2.rectangle(im, (x, 1000), (x + 26, H), (40, 52, 70), -1)
    cv2.rectangle(im, (0, 900), (W, 1010), (58, 78, 104), -1)
    for x in range(0, W, 128): cv2.line(im, (x, 900), (x, 1010), (36, 50, 68), 4, AA)
    cv2.rectangle(im, (560, 700), (900, 900), (60, 92, 150), -1); cv2.rectangle(im, (600, 740), (860, 800), (150, 210, 240), -1); return im
def heron(g, mouth='X', shut=False):
    ink, grey, pale = (52, 40, 36, 255), (168, 150, 138, 255), (226, 216, 208, 255)
    cv2.line(g, (310, 820), (300, 905), ink, 8, AA); cv2.line(g, (350, 820), (352, 905), ink, 8, AA)
    cv2.ellipse(g, (335, 740), (95, 120), 12, 0, 360, grey, -1, AA); cv2.ellipse(g, (365, 750), (52, 95), 18, 0, 360, (140, 120, 108, 255), -1, AA)
    cv2.line(g, (305, 660), (300, 560), pale, 34, AA); cv2.circle(g, (300, 535), 44, pale, -1, AA); cv2.line(g, (330, 512), (392, 470), ink, 9, AA)
    if shut: cv2.line(g, (276, 528), (300, 530), ink, 5, AA)
    else: cv2.circle(g, (288, 528), 8, ink, -1, AA)
    o = dict(X=0, A=2, B=8, C=16, D=30, E=24, F=14, G=10, H=20)[mouth]
    poly(g, [(268, 540), (150, 552 - o // 3), (268, 556)], (70, 160, 235, 255)); poly(g, [(268, 558), (165, 562 + o), (268, 574)], (50, 130, 205, 255))
d = dock(); save('dock_plate.png', d)
def layer(**k): g = np.zeros((H, W, 4), np.uint8); heron(g, **k); return g
L = layer(); full = d.copy(); a = L[:, :, 3:] / 255.0; full = (full * (1 - a) + L[:, :, :3] * a).astype(np.uint8)
save('dock.png', full); save('dock_layer-heron.png', L); save('dock_layer-heron-blink.png', layer(shut=True))
for m in 'ABCDEFGHX': save('dock_layer-heron-mouth-%s.png' % m, layer(mouth=m))
im = base((70, 52, 40), (30, 24, 22)); cv2.rectangle(im, (0, 1050), (W, H), (44, 70, 110), -1); cv2.rectangle(im, (330, 760), (720, 1050), (210, 226, 238), -1)
for y in range(800, 1040, 44): cv2.line(im, (370, y), (680, y), (150, 160, 170), 3, AA)
cv2.circle(im, (520, 420), 190, (60, 130, 200), -1, AA); cv2.circle(im, (520, 420), 110, (130, 205, 245), -1, AA); save('ticket_desk.png', im)
im = base((24, 44, 60), (10, 18, 28))
for i, y in enumerate(range(620, H, 90)): poly(im, [(x, y + int(22 * np.sin(x / 90 + i))) for x in range(0, W + 1, 16)] + [(W, y + 60), (0, y + 60)], (60 + i * 5, 50 + i * 4, 24 + i * 3))
poly(im, [(250, 600), (780, 600), (700, 720), (330, 720)], (70, 90, 170)); cv2.rectangle(im, (420, 470), (620, 600), (180, 200, 220), -1); save('river.png', im)
im = base((58, 70, 60), (24, 30, 26)); cv2.line(im, (512, 300), (512, 1180), (170, 190, 200), 18, AA); cv2.line(im, (220, 430), (804, 370), (170, 190, 200), 14, AA)
for cx, cy in ((220, 760), (804, 690)): cv2.line(im, (cx, cy - 330), (cx, cy), (150, 165, 175), 5, AA); cv2.ellipse(im, (cx, cy), (150, 46), 0, 0, 180, (70, 170, 220), -1, AA)
save('scale.png', im)
s = np.zeros((300, 800, 3), np.uint8); cv2.polylines(s, [np.array([(40 + i * 8, int(150 + 60 * np.sin(i / 5) * (1 - i / 110))) for i in range(90)], np.int32)], False, (255, 255, 255), 10, AA); save('flourish.png', s)
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=432x768:r=24:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', os.path.join(D, 'gull_flight.mp4')])

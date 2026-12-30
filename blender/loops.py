# Looping project animations (4 s, 96 frames at 24 a second).
# blender --background --factory-startup --python-exit-code 3 --python loops.py -- <aerovane|amr|beacon|home|search|bank> <out folder> [samples] [width] - [first-last-step]
import os, sys, textwrap, time
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'drone.py'), encoding='utf8').read(); cards = open(os.path.join(HERE, 'cards.py'), encoding='utf8').read()
MARK = '# ------------------------------------------------------------------ drone\n'
exec(src[:src.index(MARK)]); KIND = VIEW; N = 96
if len(a) < 6: FRAMES = [0, N - 1]
i_, e_, w_ = cards.index("if VIEW == 'amr':\n") + len("if VIEW == 'amr':\n"), cards.index('else:\n'), cards.index('w = scene.world or')
AMR, BEACON, STUDIO = textwrap.dedent(cards[i_:e_]), textwrap.dedent(cards[e_ + 6:w_]), cards[w_:]
ease = lambda t: (1 - cos(pi * min(1, max(0, t)))) / 2
seg = lambda f, x, y: ease((f - x) / (y - x))
def glow(name, col, power): m, b = principled(name, col, 0.4, Emission_Color=(*col, 1), Emission_Strength=power); M[name] = m; return b
glow('trace', (0.95, 0.14, 0.004), 0.45); glow('trace2', (0.55, 0.62, 0.66), 0.9); glow('beam', (1.0, 0.16, 0.005), 0.6)
add('screen', (0.012, 0.015, 0.018), 0.25, Coat_Weight=0.6); add('pane', (0.03, 0.036, 0.042), 0.5); add('paper', (0.78, 0.79, 0.79), 0.6); add('wall', (0.72, 0.74, 0.75), 0.6); add('slab', (0.42, 0.45, 0.47), 0.6)
def line(parent, pts, r, mat):
    cu = bpy.data.curves.new('line', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 2; s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    for p, c in zip(s.points, pts): p.co = (*c, 1)
    cu.materials.append(M[mat]); o = bpy.data.objects.new('line', cu); COL.objects.link(o); o.parent = parent; return o
def redraw(o, pts):
    for p, c in zip(o.data.splines[0].points, pts): p.co = (*c, 1)
floor_z = 0.0; blur = False; lens = 60

if KIND == 'aerovane':
    exec(src[src.index(MARK):src.index("if VIEW == 'anatomy'")]); drone = root; drone.scale = (0.5,) * 3
    alt = lambda t: 0.5 + 0.30 * sin(2 * pi * t) + 0.12 * sin(4 * pi * t + 1.0)
    lap = group('laptop', None, (1.55, 0.3, 0), radians(-16))
    box('alu', lap, (3.5, 2.3, 0.09), (0, -0.3, 0.06), bevel=0.035); box('chip', lap, (3.0, 1.0, 0.006), (0, -0.05, 0.107), bevel=0.002); box('anod', lap, (1.0, 0.62, 0.004), (0, -0.98, 0.106), bevel=0.002)
    for r_ in range(5):
        for c_ in range(14): box('dark', lap, (0.185, 0.165, 0.018), (-1.38 + c_ * 0.212, 0.34 - r_ * 0.195, 0.114), bevel=0.008)
    scr = group('screen', lap, (0, 0.86, 0.10)); scr.rotation_euler[0] = radians(-14)
    box('alu', scr, (3.5, 0.06, 2.25), (0, 0.035, 1.12), bevel=0.028); box('screen', scr, (3.36, 0.01, 2.1), (0, 0.0, 1.13), bevel=0.003)
    box('pane', scr, (2.05, 0.004, 0.95), (-0.55, -0.007, 1.60), bevel=0); box('pane', scr, (2.05, 0.004, 0.72), (-0.55, -0.007, 0.62), bevel=0); box('pane', scr, (1.0, 0.004, 1.81), (1.08, -0.007, 1.165), bevel=0)
    for k in range(1, 4): line(scr, [(-1.55, -0.012, 1.13 + k * 0.236), (0.45, -0.012, 1.13 + k * 0.236)], 0.002, 'trace2')
    K = 90; xs = [-1.53 + 1.96 * k / (K - 1) for k in range(K)]
    c1 = line(scr, [(x, -0.016, 1.6) for x in xs], 0.0125, 'trace'); c2 = line(scr, [(x, -0.016, 0.6) for x in xs], 0.007, 'trace2')
    gps_ = lambda t: (1.08 + 0.34 * sin(2 * pi * t), -0.016, 1.2 + 0.62 * cos(2 * pi * t) * (0.75 + 0.25 * sin(2 * pi * t)))
    path = line(scr, [gps_(k / 60) for k in range(61)], 0.006, 'trace2'); trail = line(scr, [gps_(0)] * 24, 0.012, 'trace'); dot = cyl('trace', scr, 0.055, 0.012, gps_(0), (pi / 2, 0, 0))
    blades = [o for o in bpy.data.objects if o.name.startswith('prop')]; bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'; blur = True
    for o in blades:
        sg = 1 if o.name in ('prop0', 'prop2') else -1; r0 = o.rotation_euler[2]
        for f in (-1, N): o.rotation_euler[2] = r0 + sg * radians(82.5) * f; o.keyframe_insert('rotation_euler', frame=f)
        for q in [o] + list(o.children): q.cycles.motion_steps = 4
    def frame(f):
        t = f / N; drone.location = (-2.35 + 0.12 * sin(2 * pi * t), -0.35, 1.15 + 1.15 * alt(t)); drone.rotation_euler = (radians(2) * sin(4 * pi * t), radians(3) * cos(2 * pi * t), radians(14 + 5 * sin(2 * pi * t)))
        redraw(c1, [(x, -0.016, 1.16 + 0.86 * alt(t - (K - 1 - k) / (K - 1) * 1.25)) for k, x in enumerate(xs)])
        redraw(c2, [(x, -0.016, 0.62 + 0.10 * sin(2 * pi * 5 * (t - (K - 1 - k) / (K - 1))) * (0.6 + 0.4 * sin(2 * pi * (t - (K - 1 - k) / (K - 1)))) + 0.05 * sin(2 * pi * 13 * (t - (K - 1 - k) / (K - 1)))) for k, x in enumerate(xs)])
        redraw(trail, [gps_(t - k * 0.012) for k in range(24)]); dot.location = gps_(t)
    pos, tgt, lens = (-2.4, -11.5, 4.2), (-0.15, 0, 1.4), 51
elif KIND == 'amr':
    root = group('robot'); exec(AMR); root.scale = (0.40,) * 3; wheels = [o for o in bpy.data.objects if o.name.startswith('wheel')]
    box('slab', None, (7.0, 5.0, 0.12), (0, 0, -0.06), bevel=0.03)
    W, H_ = 3.4, 2.4; obst = [(0.1, 0.1, 1.5, 0.75, 0.55), (-2.75, 1.75, 0.9, 0.9, 0.7), (2.8, -1.85, 0.8, 0.7, 0.5), (2.3, 2.05, 1.6, 0.4, 0.62)]
    for x, y, sx, sy in ((0, H_, 2 * W + 0.1, 0.1), (-W, 0, 0.1, 2 * H_), (W, 0, 0.1, 2 * H_)): box('wall', None, (sx, sy, 0.8), (x, y, 0.4), bevel=0.015)
    box('wall', None, (2 * W + 0.1, 0.1, 0.16), (0, -H_, 0.08), bevel=0.015)
    for x, y, sx, sy, h in obst: box('paper' if h < 0.6 else 'slab', None, (sx, sy, h), (x, y, h / 2), bevel=0.02)
    segs = []
    for x, y, sx, sy in [(0, 0, 2 * W - 0.1, 2 * H_ - 0.1)] + [o[:4] for o in obst]:
        q = [(x - sx / 2, y - sy / 2), (x + sx / 2, y - sy / 2), (x + sx / 2, y + sy / 2), (x - sx / 2, y + sy / 2)]; segs += [(q[k], q[(k + 1) % 4]) for k in range(4)]
    def cast(px, py, ang):
        dx, dy = cos(ang), sin(ang); best = 99
        for (x1, y1), (x2, y2) in segs:
            ex, ey = x2 - x1, y2 - y1; den = dx * ey - dy * ex
            if abs(den) < 1e-9: continue
            t = ((x1 - px) * ey - (y1 - py) * ex) / den; u = ((x1 - px) * dy - (y1 - py) * dx) / den
            if t > 0.01 and 0 <= u <= 1: best = min(best, t)
        return best
    way = lambda t: (0.05 + 1.95 * cos(2 * pi * t), 0.02 + 1.35 * sin(2 * pi * t))
    # map dots along every wall: they appear when the LiDAR sees them, then slowly fade for the next lap
    dots = []; HZ = 0.60
    for (x1, y1), (x2, y2) in segs:
        n = max(2, int(math.hypot(x2 - x1, y2 - y1) / 0.13))
        for k in range(n): dots.append([x1 + (x2 - x1) * (k + 0.5) / n, y1 + (y2 - y1) * (k + 0.5) / n, -99, None])
    R0 = 0.25  # whole turns per loop, so it repeats without a jump
    seen = [[False] * N for _ in dots]
    for f in range(N):
        px, py = way(f / N); a0 = f * R0 * 2 * pi / 3
        for d, s_ in zip(dots, seen):
            ang = math.atan2(d[1] - py, d[0] - px); r_ = math.hypot(d[0] - px, d[1] - py)
            if r_ < 3.1 and cast(px, py, ang) > r_ - 0.05 and (ang - a0) % (2 * pi) < R0 * 2 * pi / 3 + 0.02: s_[f] = True
    for d in dots: d[3] = cyl('trace', None, 0.042, 0.03, (d[0], d[1], 0.83 if max(abs(d[0]) / W, abs(d[1]) / H_) > 0.95 and d[1] > -H_ + 0.1 else HZ), n=12)
    for d in dots:
        for x, y, sx, sy, h in obst:
            if abs(d[0] - x) <= sx / 2 + 0.01 and abs(d[1] - y) <= sy / 2 + 0.01: d[3].location.z = h + 0.02
        if d[1] < -H_ + 0.1: d[3].location.z = 0.18
    rays = [line(None, [(0, 0, HZ), (1, 0, HZ)], 0.011 - k * 0.0012, 'beam') for k in range(7)]
    def frame(f):
        t = f / N; px, py = way(t); qx, qy = way(t + 0.002); th = math.atan2(qy - py, qx - px)
        root.location = (px, py, 0); root.rotation_euler[2] = th + pi / 2
        for o in wheels: o.rotation_euler[0] = 2 * pi * 8 * t
        a0 = f * R0 * 2 * pi / 3
        for k, r_ in enumerate(rays):
            an = a0 + R0 * 2 * pi / 3 - k * 0.075; L_ = min(3.1, cast(px, py, an)); redraw(r_, [(px, py, 0.70), (px + L_ * cos(an), py + L_ * sin(an), HZ)])
        for d, s_ in zip(dots, seen):
            ago = next((k for k in range(N) if s_[(f - k) % N]), 999); v = 0 if ago == 999 else max(0, 1 - ago / 80) ** 0.6; v *= 1 + 0.7 * max(0, 1 - ago / 5)
            d[3].scale = (max(v, 0.001),) * 3
    pos, tgt, lens, floor_z = (-3.2, -10.2, 7.6), (0.05, -0.1, 0.15), 49, -0.12
elif KIND == 'beacon':
    root = group('device', None, (-1.0, 0, 0)); exec(BEACON); root.scale = (0.86,) * 3
    btn = next(o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials[0] == M['orange'] and abs(o.location.x - 0.86) < 0.01)
    led = M['ledR'].node_tree.nodes; led = next(n for n in led if n.type == 'BSDF_PRINCIPLED')
    ph = group('phone', None, (2.05, -0.35, 0.10), radians(-10)); ph.rotation_euler[0] = radians(24); ph.location.z = 0.55
    box('anod', ph, (1.5, 2.9, 0.13), (0, 0, 0), bevel=0.06); box('screen', ph, (1.4, 2.8, 0.01), (0, 0, 0.066), bevel=0.004); box('paper', ph, (1.32, 2.3, 0.006), (0, -0.12, 0.073), bevel=0)
    for x, y, sx, sy, an in ((0, 0.3, 1.32, 0.10, 0), (0, -0.62, 1.32, 0.07, 0), (-0.28, -0.12, 0.09, 2.3, 0), (0.36, -0.12, 0.06, 2.3, 0)): box('wall' if sy < 0.09 else 'slab', ph, (sx, sy, 0.004), (x, y, 0.078), bevel=0)
    box('ledG', ph, (0.24, 0.4, 0.003), (0.05, -0.2, 0.077), bevel=0) if False else None
    pin = group('pin', ph, (-0.28, 0.3, 0.085)); pin.rotation_euler[0] = radians(-68); lathe('orange', pin, [(0, 0), (0.05, 0.1), (0.14, 0.27), (0.155, 0.36), (0.13, 0.45), (0.07, 0.505), (0, 0.52)], n=48); cyl('paper', pin, 0.06, 0.02, (0, -0.15, 0.36), (pi / 2, 0, 0))
    halo = lathe('trace', ph, [(0.92, 0), (1, 0), (1, 0.006), (0.92, 0.006), (0.92, 0)], (-0.28, 0.3, 0.082), n=64)
    tip = Vector((-1.0 + 0.5 * 0.86, 0.97 * 0.86, 1.42 * 0.86)); rings = []
    for k in range(4):
        b = glow(f'ring{k}', (1.0, 0.16, 0.005), 0.5); o = lathe(f'ring{k}', None, [(0.985, -0.012), (1.0, 0), (0.985, 0.012), (0.97, 0), (0.985, -0.012)], tip, n=96); rings.append((o, b))
    def frame(f):
        press = seg(f, 6, 12) * (1 - seg(f, 18, 26)); btn.location.z = 0.295 - 0.075 * press
        led.inputs['Emission Strength'].default_value = 1 + 14 * (12 < f < 88) * (0.5 + 0.5 * cos(2 * pi * (f - 12) / 12))
        for k, (o, b) in enumerate(rings):
            u = (f - 14 - k * 11) / 40; on = 0 < u < 1; o.scale = (0.12 + 2.3 * max(u, 0),) * 3 if on else (0.001,) * 3
            b.inputs['Alpha'].default_value = max(0, 1 - u) ** 1.3 if on else 0
        g = seg(f, 42, 52) * (1 - seg(f, 88, 95)); pin.scale = (max(0.001, g),) * 3; pin.location.z = 0.085 + 0.5 * (1 - seg(f, 42, 52)) * (f < 60)
        u = ((f - 52) % 14) / 14; halo.scale = (0.08 + 0.3 * u, 0.08 + 0.3 * u, 1) if 52 < f < 88 else (0.001,) * 3
    pos, tgt, lens = (-1.6, -9.4, 6.6), (0.3, 0.05, 0.5), 60
elif KIND == 'home':
    bd = group('board', None, (-1.0, -0.2, 0.12), radians(8))
    box('pcb', bd, (3.4, 2.3, 0.05), (0, 0, 0), bevel=0.012)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('gold', bd, 0.06, 0.12, (sx * 1.55, sy * 1.0, -0.06), n=6); screw(bd, sx * 1.55, sy * 1.0, 0.025, 0.06)
    leds = []
    for k in range(4):
        x = -1.15 + k * 0.62; box('blue', bd, (0.5, 0.62, 0.48), (x, 0.42, 0.27), bevel=0.03); box('label', bd, (0.36, 0.2, 0.003), (x, 0.36, 0.512), bevel=0)
        box('ledG', bd, (0.5, 0.26, 0.26), (x, 0.92, 0.155), bevel=0.02).data.materials[0] = M['pcb']
        for q in (-1, 1): cyl('steel', bd, 0.06, 0.012, (x + q * 0.12, 0.92, 0.29))
        box('chip', bd, (0.16, 0.22, 0.09), (x, -0.08, 0.07), bevel=0.01); b = glow(f'led{k}', (1.0, 0.2, 0.02), 0.1); box(f'led{k}', bd, (0.075, 0.045, 0.035), (x + 0.17, -0.08, 0.043), bevel=0.006); leds.append(b)
        line(bd, [(x, -0.2, 0.027), (x, -0.36, 0.027), (0.0 + k * 0.05, -0.46, 0.027)], 0.012, 'gold')
    box('chip', bd, (1.05, 0.62, 0.02), (0.1, -0.72, 0.05), bevel=0.004); box('alu', bd, (0.66, 0.54, 0.08), (-0.02, -0.72, 0.095), bevel=0.014)
    for k in range(5): box('gold', bd, (0.025, 0.10 if k % 2 else 0.4, 0.004), (0.42 + k * 0.035, -0.72, 0.063), bevel=0)
    cyl('chip', bd, 0.12, 0.3, (-0.95, -0.66, 0.17), bevel=0.012); cyl('alu', bd, 0.105, 0.006, (-0.95, -0.66, 0.322)); cyl('chip', bd, 0.09, 0.24, (-1.28, -0.66, 0.14), bevel=0.01)
    box('alu', bd, (0.3, 0.26, 0.14), (1.5, -0.55, 0.09), bevel=0.03)
    # lamp
    lamp = group('lamp', None, (1.75, 0.7, 0)); cyl('anod', lamp, 0.42, 0.1, (0, 0, 0.05), bevel=0.02); cyl('anod', lamp, 0.05, 0.7, (0, 0, 0.4)); lathe('alu', lamp, [(0, 0), (0.17, 0), (0.17, 0.26), (0.13, 0.3), (0, 0.3)], (0, 0, 0.72))
    bulb = glow('bulb', (1.0, 0.72, 0.40), 0.1); lathe('bulb', lamp, [(0.13, 0), (0.15, 0.1)] + [(0.36 * sin(t), 0.44 - 0.36 * cos(t)) for t in [0.45 + k * (pi - 0.45) / 20 for k in range(21)]], (0, 0, 1.0), n=64)
    pl = bpy.data.lights.new('pl', 'POINT'); pl.color = (1, 0.7, 0.4); pl.shadow_soft_size = 0.36; po = bpy.data.objects.new('pl', pl); COL.objects.link(po); po.location = (1.75, 0.2, 1.5)
    # fan
    fan = group('fan', None, (2.5, -0.75, 0)); cyl('anod', fan, 0.4, 0.09, (0, 0, 0.045), bevel=0.02); cyl('anod', fan, 0.045, 0.75, (0, 0.06, 0.42)); cyl('white', fan, 0.16, 0.3, (0, 0.05, 0.95), (pi / 2, 0, 0), 0.03)
    for r_ in (0.66, 0.5, 0.34): lathe('alu', fan, [(r_ - 0.012, 0), (r_, 0.012), (r_ + 0.012, 0), (r_, -0.012), (r_ - 0.012, 0)], (0, -0.22, 0.95), (pi / 2, 0, 0))
    for k in range(12): cyl('alu', fan, 0.008, 0.66, (0.33 * sin(k * pi / 6), -0.23, 0.95 + 0.33 * cos(k * pi / 6)), (0, k * pi / 6, 0), n=8)
    rotor = group('rotor', fan, (0, -0.13, 0.95)); cyl('orangeA', rotor, 0.12, 0.1, (0, 0, 0), (pi / 2, 0, 0), 0.02)
    for k in range(4): g = group('b', rotor); g.rotation_euler[1] = k * pi / 2; box('orange', g, (0.26, 0.02, 0.42), (0.03, 0, 0.36), (0, 0, 0.45), 0.008)
    wire(None, [(0.15, 0.95, 0.2), (0.7, 1.35, 0.05), (1.2, 1.1, 0.03), (1.45, 0.85, 0.05)], 0.025, 'rubber'); wire(None, [(0.75, 0.85, 0.2), (1.3, 0.35, 0.04), (1.9, -0.3, 0.03), (2.3, -0.55, 0.05)], 0.025, 'rubber')
    spin = lambda f: 2 * pi * 6 * (seg(f, 34, 58) * 0.5 + max(0, min(1, (f - 46) / 34)) * 0.5)
    def frame(f):
        l = seg(f, 10, 14) * (1 - seg(f, 80, 84)); s_ = 1.0 if 32 <= f < 74 else 0.0
        for k, v in enumerate((l, s_, 0, 0)): leds[k].inputs['Emission Strength'].default_value = 0.02 + 3 * v
        bulb.inputs['Emission Strength'].default_value = 0.10 + 1.7 * l; pl.energy = 130 * l; rotor.rotation_euler[1] = spin(f)
    pos, tgt, lens = (-1.2, -9.6, 5.4), (0.32, 0.05, 0.6), 54
elif KIND == 'search':
    docs = []; hits = {(0, 2), (1, 4), (1, 1), (2, 3), (3, 0), (3, 5)}
    for ln in range(4):
        x = -2.4 + ln * 1.6; box('slab', None, (1.4, 5.2, 0.05), (x, 0, 0.025), bevel=0.02)
        for k in range(6):
            g = group('doc', None, (x, -2.1 + k * 0.84, 0.06)); m, b = principled(f'doc{ln}{k}', (0.80, 0.81, 0.81), 0.55); M[f'doc{ln}{k}'] = m
            box(f'doc{ln}{k}', g, (1.0, 0.66, 0.035), (0, 0, 0.02), bevel=0.012)
            for q, w0 in enumerate((0.7, 0.8, 0.5)): box('slab', g, (w0, 0.05, 0.004), (-0.42 + w0 / 2, 0.18 - q * 0.17, 0.0395), bevel=0)
            docs.append((ln, k, g, b, (ln, k) in hits))
    bars = []
    for ln in range(4):
        g = group('scan', None, (-2.4 + ln * 1.6, 0, 0)); box('beam', g, (1.36, 0.035, 0.02), (0, 0, 0.17), bevel=0.006)
        for sx in (-1, 1): box('anod', g, (0.07, 0.2, 0.3), (sx * 0.72, 0, 0.15), bevel=0.02)
        box('anod', g, (1.5, 0.12, 0.07), (0, 0, 0.32), bevel=0.02); box('orangeA', g, (0.4, 0.125, 0.02), (0, 0, 0.345), bevel=0.004); bars.append(g)
    st = [(4, 62), (9, 70), (2, 58), (12, 74)]
    def frame(f):
        for ln, g in enumerate(bars): g.location.y = -2.55 + 5.1 * (seg(f, *st[ln]) - seg(f, 78, 95))
        for ln, k, g, b, hit in docs:
            y0 = -2.1 + k * 0.84; t = next((q for q in range(N) if -2.55 + 5.1 * seg(q, *st[ln]) >= y0), 0)
            v = seg(f, t, t + 7) * (1 - seg(f, 80, 92)) if hit else 0; g.location.z = 0.06 + 0.34 * v; g.rotation_euler[0] = radians(16) * v
            b.inputs['Base Color'].default_value = (0.80 + 0.05 * v, 0.81 - 0.66 * v, 0.81 - 0.80 * v, 1)
    pos, tgt, lens = (-3.4, -10.4, 7.4), (0.05, -0.15, 0.0), 53
else:
    safe = group('safe', None, (0.75, 0.5, 0)); W_, D_, H2 = 2.5, 2.0, 2.5
    for c, s_ in (((0, D_ / 2 - 0.08, H2 / 2 + 0.12), (W_, 0.16, H2)), ((-W_ / 2 + 0.08, 0, H2 / 2 + 0.12), (0.16, D_, H2)), ((W_ / 2 - 0.08, 0, H2 / 2 + 0.12), (0.16, D_, H2)), ((0, 0, 0.2), (W_, D_, 0.16)), ((0, 0, H2 + 0.04), (W_, D_, 0.16))): box('dark', safe, s_, c, bevel=0.03)
    box('anod', safe, (W_ - 0.3, D_ - 0.3, 0.03), (0, 0, 1.25), bevel=0.006)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('rubber', safe, 0.12, 0.12, (sx * 1.0, sy * 0.8, 0.06))
    door = group('door', safe, (W_ / 2 - 0.1, -D_ / 2, H2 / 2 + 0.12)); box('dark', door, (W_ - 0.06, 0.2, H2 - 0.04), (-W_ / 2 + 0.1, 0, 0), bevel=0.04); box('anod', door, (W_ - 0.5, 0.03, H2 - 0.5), (-W_ / 2 + 0.1, -0.1, 0), bevel=0.03)
    dial = group('dial', door, (-W_ / 2 + 0.1, -0.16, 0.1)); lathe('alu', dial, [(0, 0), (0.3, 0), (0.3, 0.07), (0.26, 0.1), (0, 0.1)], (0, 0.03, 0), (pi / 2, 0, 0)); lathe('orangeA', dial, [(0.30, 0.02), (0.315, 0.03), (0.315, 0.05), (0.30, 0.06)], (0, 0.03, 0), (pi / 2, 0, 0))
    for k in range(3): cyl('steel', dial, 0.035, 1.0, (0, -0.09, 0), (0, k * pi / 3, 0), 0.01)
    for sz in (-0.8, 0.8): cyl('steel', door, 0.07, 0.4, (0.06, -0.06, sz), bevel=0.01)
    def coin(loc, parent=None):
        g = group('coin', parent, loc); cyl('gold', g, 0.3, 0.075, bevel=0.012, n=72); lathe('gold', g, [(0.24, 0.037), (0.25, 0.043), (0.26, 0.037)], n=72); return g
    for x, y, n_ in ((-0.55, -0.35, 5), (0.15, -0.2, 7), (0.75, -0.4, 4), (-0.2, 0.35, 6)):
        for k in range(n_): coin((x, y, 0.32 + k * 0.077), safe)
    piles = [(-2.35, -0.5, 4), (-1.75, -1.15, 6), (-2.6, -1.35, 3)]
    for x, y, n_ in piles:
        for k in range(n_): coin((x + 0.012 * sin(k * 5), y, 0.04 + k * 0.077))
    fly = [coin((0, 0, 0)) for _ in range(3)]
    def frame(f):
        op = seg(f, 6, 24) * (1 - seg(f, 62, 78)); door.rotation_euler[2] = radians(112) * op; dial.rotation_euler[1] = -2 * pi / 3 * 2 * seg(f, 0, 8) + 2 * pi / 3 * 2 * seg(f, 78, 90)
        for k, c_ in enumerate(fly):
            x0, y0, n_ = piles[k]; z0 = 0.04 + n_ * 0.077; u = seg(f, 24 + k * 9, 42 + k * 9); x1, y1, z1 = 0.75 - 0.5 + k * 0.5, 0.1, 1.31
            c_.location = (x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - 0.9 * sin(pi * u), z0 + (z1 - z0) * u + 0.9 * sin(pi * u)); c_.rotation_euler = (2 * pi * u, 0, 0)
            if f >= 80: g_ = seg(f, 80, 92); c_.location = (x0, y0, z0 + 0.5 * (1 - g_)); c_.scale = (max(0.001, g_),) * 3
            else: c_.scale = (1,) * 3
    pos, tgt, lens = (-4.4, -9.6, 4.6), (-0.1, -0.2, 1.05), 48

SIZE = WIDTH
exec(STUDIO[:STUDIO.index('r.filepath = OUT')])
c.adaptive_threshold = 0.06; c.max_bounces = 4; c.denoising_use_gpu = True; c.denoising_prefilter = 'FAST'; r.use_persistent_data = True; r.use_motion_blur = blur; r.motion_blur_shutter = 0.5
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; os.makedirs(OUT, exist_ok=True)
for f in range(FRAMES[0], FRAMES[1] + 1, FRAMES[2] if len(FRAMES) > 2 else 1):
    t0 = time.time(); scene.frame_set(f); frame(f); r.filepath = f'{OUT}/f{f:04d}.png'; bpy.ops.render.render(write_still=True); print('FRAME', f, f'{time.time() - t0:.1f}s', flush=True)

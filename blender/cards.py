# Project card pictures. Reuses the materials and helpers at the top of drone.py.
# blender --background --factory-startup --python-exit-code 3 --python cards.py -- <amr|beacon> <out.png> [samples] [width]
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'drone.py'), encoding='utf8').read()
exec(src[:src.index('# ------------------------------------------------------------------ drone\n')])
root = group('model')

if VIEW == 'amr':
    # four-wheel skid-steer robot with a LiDAR on top; front is -Y
    for sx in (-1, 1):
        for sy in (-1, 1):
            w_ = group('wheel', root, (sx * 1.22, sy * 0.78, 0.52))
            R = (0, pi / 2, 0)
            lathe('rubber', w_, [(0.36, -0.17), (0.47, -0.17), (0.52, -0.12), (0.52, 0.12), (0.47, 0.17), (0.36, 0.17), (0.36, -0.17)], rot=R, n=96)
            for k in range(26):
                t = 2 * pi * k / 26
                for q in (-1, 1): box('rubber', w_, (0.13, 0.055, 0.03), (q * 0.075, 0.525 * cos(t + q * 0.06), 0.525 * sin(t + q * 0.06)), (t + pi / 2, 0, 0), 0.008)
            lathe('alu', w_, [(0, 0.10), (0.10, 0.10), (0.12, 0.06), (0.30, 0.05), (0.33, 0.12), (0.365, 0.12), (0.365, -0.12), (0, -0.12)], rot=(0, sx * pi / 2, 0), n=72)
            for k in range(6):
                t = 2 * pi * k / 6; cyl('steel', w_, 0.022, 0.04, (sx * 0.085, 0.2 * cos(t), 0.2 * sin(t)), R, 0.004, 20)
            cyl('orangeA', w_, 0.07, 0.05, (sx * 0.11, 0, 0), R, 0.008)
    box('dark', root, (1.86, 2.5, 0.42), (0, 0, 0.66), bevel=0.07)
    box('orange', root, (1.875, 2.515, 0.05), (0, 0, 0.74), bevel=0.02)
    box('black', root, (1.5, 0.05, 0.2), (0, -1.25, 0.62), bevel=0.02)
    for sx in (-1, 1): cyl('label', root, 0.06, 0.03, (sx * 0.55, -1.275, 0.62), (pi / 2, 0, 0), 0.006)
    group_ = root
    plate(root, rect(0, 0, 1.8, 2.4, 0.18), [rect(sx * 0.68, 0.1, 0.12, 0.8) for sx in (-1, 1)], 0.90, 0.04)
    for sx in (-1, 1):
        for y in (-1.02, 0, 1.02): screw(root, sx * 0.8, y, 0.92, 0.035)
    for sx in (-1, 1):
        for y in (-0.55, 0.45): cyl('orangeA', root, 0.04, 0.5, (sx * 0.5, y, 1.17), n=6, bevel=0.004); screw(root, sx * 0.5, y, 1.445, 0.034)
    plate(root, rect(0, -0.05, 1.3, 1.35, 0.16), [], 1.43, 0.035)
    # computer between the decks
    box('pcb', root, (0.72, 0.62, 0.02), (0, -0.05, 1.0), bevel=0.004); box('alu', root, (0.34, 0.34, 0.03), (-0.05, -0.05, 1.03), bevel=0.004)
    for k in range(10): box('alu', root, (0.014, 0.34, 0.1), (-0.2 + k * 0.034, -0.05, 1.09), bevel=0.002)
    for y in (-0.24, 0.02): box('alu', root, (0.17, 0.2, 0.16), (0.28, y, 1.09), bevel=0.008)
    # LiDAR
    zl = 1.45
    box('black', root, (0.72, 0.86, 0.12), (0, -0.05, zl + 0.06), bevel=0.05)
    lathe('anod', root, [(0, 0), (0.33, 0), (0.33, 0.05), (0.30, 0.07), (0, 0.07)], (0, -0.12, zl + 0.12))
    lathe('black', root, [(0, 0), (0.31, 0), (0.32, 0.02), (0.32, 0.22), (0.30, 0.25), (0, 0.255)], (0, -0.12, zl + 0.19), n=96)
    lathe('glass', root, [(0.322, 0.06), (0.325, 0.07), (0.325, 0.16), (0.322, 0.17)], (0, -0.12, zl + 0.19), n=96)
    lathe('orangeA', root, [(0.12, 0.254), (0.13, 0.258), (0.14, 0.254)], (0, -0.12, zl + 0.19))
    # emergency stop and antenna at the back
    cyl('yellow', root, 0.13, 0.08, (-0.52, 0.92, 0.96), bevel=0.012); lathe('red', root, [(0, 0), (0.05, 0), (0.05, 0.05), (0.11, 0.07), (0.12, 0.1), (0.09, 0.135), (0, 0.145)], (-0.52, 0.92, 1.0))
    cyl('gold', root, 0.04, 0.07, (0.55, 0.95, 0.95), n=6); cyl('rubber', root, 0.032, 0.85, (0.55, 0.95, 1.40), bevel=0.012, r2=0.024)
    for k, m in enumerate(('red', 'rubber', 'yellow')): wire(root, [(-0.1 + k * 0.05, 0.25, 1.0), (-0.12 + k * 0.05, 0.42, 1.04), (-0.14 + k * 0.06, 0.6, 0.98), (-0.14 + k * 0.06, 0.74, 0.90)], 0.018, m)
    pos, tgt, lens, floor_z = (-5.4, -9.2, 4.4), (0, -0.05, 0.82), 66, 0.0
else:
    # ESP32 board, GPS/GSM module with ceramic antenna, and the SOS button
    box('chip', root, (3.3, 2.2, 0.03), (0, 0, 0.12), bevel=0.006)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('alu', root, 0.07, 0.10, (sx * 1.5, sy * 0.95, 0.05), n=6); screw(root, sx * 1.5, sy * 0.95, 0.135, 0.07)
    # ESP32 module on its carrier
    for y in (0.05, 0.77):
        box('chip', root, (1.5, 0.07, 0.17), (-0.72, y, 0.22), bevel=0.005)
        for k in range(15): box('gold', root, (0.018, 0.018, 0.3), (-1.37 + k * 0.093, y, 0.25), bevel=0)
    box('dark', root, (1.62, 0.82, 0.03), (-0.72, 0.41, 0.33), bevel=0.006)
    box('chip', root, (0.75, 0.56, 0.02), (-0.36, 0.41, 0.355), bevel=0.003); box('alu', root, (0.52, 0.48, 0.07), (-0.42, 0.41, 0.395), bevel=0.012)
    text_ = [(-0.42, 0.41, 0.432)]
    for k in range(6): box('gold', root, (0.02, 0.09 if k % 2 else 0.36, 0.004), (-0.10 + k * 0.022, 0.41, 0.367), bevel=0)
    box('alu', root, (0.2, 0.28, 0.1), (-1.46, 0.41, 0.395), bevel=0.025); box('chip', root, (0.16, 0.16, 0.03), (-1.0, 0.45, 0.36), bevel=0.004)
    for y in (0.17, 0.65): box('alu', root, (0.11, 0.09, 0.05), (-1.32, y, 0.37), bevel=0.008); cyl('chip', root, 0.026, 0.02, (-1.32, y, 0.40))
    cyl('ledR', root, 0.022, 0.012, (-1.08, 0.66, 0.35))
    # GPS / GSM module
    box('pcb', root, (1.12, 1.12, 0.03), (0.86, 0.36, 0.19), bevel=0.006); box('alu', root, (0.62, 0.56, 0.08), (0.68, 0.12, 0.245), bevel=0.012)
    box('label', root, (0.44, 0.30, 0.002), (0.68, 0.12, 0.287), bevel=0)
    for k in range(11): box('gold', root, (0.05, 0.05, 0.008), (0.38 + k * 0.095, -0.155, 0.209), bevel=0.002)
    box('label', root, (0.40, 0.40, 0.12), (1.14, 0.66, 0.265), bevel=0.012); box('alu', root, (0.33, 0.33, 0.004), (1.14, 0.66, 0.327), bevel=0); cyl('gold', root, 0.025, 0.012, (1.17, 0.68, 0.331))
    cyl('gold', root, 0.055, 0.10, (0.5, 0.82, 0.25), n=6); cyl('rubber', root, 0.05, 1.15, (0.5, 0.90, 0.84), (-0.12, 0, 0), 0.02, r2=0.04)
    # SOS button
    box('black', root, (0.62, 0.62, 0.16), (0.86, -0.66, 0.215), bevel=0.04); lathe('alu', root, [(0.20, 0), (0.25, 0), (0.25, 0.05), (0.22, 0.065), (0.20, 0.05)], (0.86, -0.66, 0.295))
    lathe('orange', root, [(0, 0), (0.195, 0), (0.195, 0.10), (0.175, 0.13), (0.10, 0.145), (0, 0.15)], (0.86, -0.66, 0.295), n=96)
    # battery pouch and wiring
    box('alu', root, (1.35, 0.72, 0.14), (-0.75, -0.58, 0.215), bevel=0.05); box('blue', root, (0.9, 0.725, 0.145), (-0.80, -0.58, 0.215), bevel=0.05)
    for k, m in enumerate(('red', 'rubber')): wire(root, [(-0.08, -0.55 - k * 0.07, 0.22), (0.10, -0.52 - k * 0.09, 0.30), (0.26, -0.40 - k * 0.05, 0.24), (0.30, -0.28, 0.17)], 0.022, m)
    for k, m in enumerate(('yellow', 'label', 'orange', 'blue')): wire(root, [(-0.06 - k * 0.093, 0.05, 0.36), (0.02 - k * 0.06, -0.06 - k * 0.02, 0.50 + k * 0.03), (0.26, -0.06 + k * 0.03, 0.42 + k * 0.03), (0.42 + k * 0.095, -0.15, 0.22)], 0.018, m)
    pos, tgt, lens, floor_z = (-3.6, -7.4, 5.4), (0.02, 0.05, 0.52), 62, 0.0

w = scene.world or bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.80, 0.84, 0.88, 1); bg.inputs[1].default_value = 0.5
def light(loc, size, power, sy, color=(1, 1, 1)):
    l = bpy.data.lights.new('area', 'AREA'); l.energy = power; l.color = color; l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy
    o = bpy.data.objects.new('area', l); COL.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 0.5)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((-2, -2, 9), 7, 1000, 4); light((-8, -5, 2.5), 2.2, 560, 7, (0.86, 0.93, 1)); light((7.5, 5.5, 3.5), 2, 480, 7, (1, 0.92, 0.84)); light((-5, 8, 4), 2, 800, 6)
fl = bmesh.new(); bmesh.ops.create_grid(fl, x_segments=1, y_segments=1, size=80); add('floor', (0.6, 0.6, 0.6), 0.9); put(fl, 'floor', None, (0, 0, floor_z)).is_shadow_catcher = True
cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); COL.objects.link(co); scene.camera = co
co.location = pos; co.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cd.lens = lens
r = scene.render; r.engine = 'CYCLES'; c = scene.cycles
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'CUDA'
for d in pr.get_devices_for_type('CUDA'): d.use = d.type == 'CUDA'
c.device = 'GPU'; c.samples = SAMPLES; c.adaptive_threshold = 0.03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6
r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, WIDTH * 3 // 5, 100; r.film_transparent = True
scene.view_settings.view_transform = 'Khronos PBR Neutral'; scene.view_settings.exposure = -0.25
r.filepath = OUT; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
bpy.ops.render.render(write_still=True); print('RENDERED', OUT, flush=True)

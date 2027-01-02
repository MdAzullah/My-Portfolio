# 60 pictures a second: same motion as film2.py (made from it), with the frames in between. Skips pictures that exist.
# Hero shots, 30 frames a second: arrival, landing on the H pad, and the anatomy that follows the scroll.
# blender --background --factory-startup --python-exit-code 3 --python film2.py -- <shot> <out folder> [samples] [width] - [first-last-step]
# shot: left | right | top | bottom (80 transparent frames at 24 a second of the drone alone, flying in from that side; the page moves the picture)
#       land (60, touches down and stops) | anat (110, comes apart) | plates (0: empty pad, 1: pad with the shadow of the hovering drone)
import os, sys, json, time
from mathutils import Quaternion
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'drone.py'), encoding='utf8').read()
exec(src[:src.index("if VIEW == 'anatomy'")])
SHOT = VIEW; COUNT = {'takeoff': 64, 'land': 60, 'anat': 110, 'plates': 2}.get(SHOT, 80)
if len(a) < 6: FRAMES = [0, COUNT - 1]
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
ease = lambda t: (1 - cos(pi * min(1, max(0, t)))) / 2
seg = lambda f, x, y: ease((f - x) / (y - x))
drone_objs = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE', 'FONT')]
HOVER, LIFT, GROUND = 1.5, 0.85, -1.212

# ---- landing pad: machined deck, big H, orange ring, edge lights
pad = group('pad', None, (0, 0, GROUND)); R = 2.45; TOP = 0.0
add('deck', (0.035, 0.038, 0.042), 0.62, g=(40, 0.35, 0.05)); add('paint', (0.80, 0.81, 0.81), 0.55, g=(40, 0.3)); add('paintO', (0.80, 0.10, 0.005), 0.5, g=(40, 0.3)); add('lamp', (1.0, 0.45, 0.12), 0.3, Emission_Color=(1, 0.3, 0.05, 1), Emission_Strength=2.5)
lathe('deck', pad, [(0, -0.02), (R - 0.05, -0.02), (R, -0.05), (R, -0.17), (R - 0.05, -0.2), (0, -0.2)], n=160)
lathe('alu', pad, [(R + 0.002, -0.075), (R + 0.03, -0.085), (R + 0.03, -0.135), (R + 0.002, -0.145)], n=160)
lathe('dark', pad, [(R - 0.28, -0.2), (R - 0.32, -0.27), (0, -0.27)], n=120)
lathe('paintO', pad, [(R - 0.36, -0.0195), (R - 0.36, -0.017), (R - 0.22, -0.017), (R - 0.22, -0.0195)], n=160)
lathe('paint', pad, [(R - 0.47, -0.0195), (R - 0.47, -0.017), (R - 0.43, -0.017), (R - 0.43, -0.0195)], n=160)
hh = group('h', pad, (0, 0, 0), radians(-23))  # turned to face the viewer
for sx in (-1, 1): box('paint', hh, (0.40, 2.5, 0.004), (sx * 0.74, 0, -0.0165), bevel=0)
box('paint', hh, (1.1, 0.40, 0.004), (0, 0, -0.0165), bevel=0)
for k in range(12):
    t = 2 * pi * (k + 0.5) / 12; cyl('anod', pad, 0.075, 0.03, ((R - 0.11) * cos(t), (R - 0.11) * sin(t), -0.012), bevel=0.006); cyl('lamp', pad, 0.045, 0.036, ((R - 0.11) * cos(t), (R - 0.11) * sin(t), -0.008), bevel=0.006)
for k in range(24): t = 2 * pi * k / 24; screw(pad, (R - 0.17) * cos(t + 0.02), (R - 0.17) * sin(t + 0.02), -0.022, 0.028)
pad_objs = [o for o in bpy.data.objects if o.type == 'MESH' and o not in drone_objs]

# ---- camera
cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); COL.objects.link(co); scene.camera = co; cd.lens = 62
def camera(g):
    az = radians(-124 + 11 * g); el = radians(17.5 + 1.5 * g); dist = 15.7 + 0.9 * g; t_ = Vector((0, 0, 0.42 + 0.66 * g))
    co.location = t_ + dist * Vector((cos(el) * cos(az), cos(el) * sin(az), sin(el))); co.rotation_euler = (t_ - co.location).to_track_quat('-Z', 'Y').to_euler()
camera(0); bpy.context.view_layer.update(); side = co.matrix_world.to_3x3() @ Vector((1, 0, 0)); flat = Vector((0, 0, 1)).cross(side)  # flat: away from the viewer

blades = [o for o in bpy.data.objects if o.name.startswith('prop')]; rest = {o.name: o.rotation_euler[2] for o in blades}
def spin(left):
    for o in blades: o.rotation_euler[2] = rest[o.name] - (1 if o.name in ('prop0', 'prop2') else -1) * radians(left)
root.rotation_mode = 'QUATERNION'; FULL = 82.0
key = lambda o, p, f: o.keyframe_insert(p, frame=f)
if SHOT in ('left', 'right', 'top', 'bottom'):
    move = {'left': side, 'right': -side, 'top': -flat, 'bottom': flat}[SHOT]; axis = Vector((0, 0, 1)).cross(move); yaw = {'left': -38, 'right': 38, 'top': 14, 'bottom': -160 * 0}[SHOT]
    for f in range(-1, COUNT + 1):
        u = f / (COUNT - 1)
        # lean follows the flight: forward while cruising, back while braking, then a small settling sway (same curve as flown() on the page)
        s_ = min(1, max(0, (u - 0.28) / 0.54)); after = max(0, u - 0.82) / 0.18
        lean = 13 * (1 + cos(pi * s_)) / 2 - 15 * sin(pi * s_) ** 1.5 + 2.2 * sin(2 * pi * after) * (1 - min(1, after))
        root.location = (0, 0, HOVER + 0.05 * sin(u * 9) * (1 - min(1, max(0, u)))); root.rotation_quaternion = Quaternion(axis, radians(lean)) @ Quaternion((0, 0, 1), radians(yaw * (1 - seg(u, 0.25, 0.92))))
        key(root, 'location', f); key(root, 'rotation_quaternion', f)
        spin(FULL * (COUNT - 1 - f) + 0.0)
        for o in blades: key(o, 'rotation_euler', f)
elif SHOT == 'takeoff':  # from standing still on the pad to the hover where 'land' begins
    speed = lambda f: FULL * seg(f, 0, 32); turned = 0.0
    for f in range(-1, COUNT + 1):
        q = min(1, max(0, (f - 25) / 37)); rise = q ** 3 * (q * (6 * q - 15) + 10); air = sin(pi * q)
        root.location = (0, 0, HOVER * rise); root.rotation_quaternion = Quaternion(side, radians(1.1) * sin((f - 25) / 5.5) * air) @ Quaternion(flat, radians(1.4) * sin((f - 25) / 7) * air)
        key(root, 'location', f); key(root, 'rotation_quaternion', f); spin(-turned); turned += speed(max(0, f)) if f >= 0 else 0
        for o in blades: key(o, 'rotation_euler', f)
elif SHOT == 'land':
    speed = lambda f: FULL * (1 - seg(f, 27, 58)) if f < 58 else 0
    left = [0.0] * (COUNT + 1)
    for f in range(COUNT - 1, -1, -1): left[f] = left[f + 1] + speed(f)
    for f in range(-1, COUNT + 1):
        q = min(1, max(0, f / 30)); fall = q * q * (3 - 2 * q); dip = 0.022 * sin(pi * min(1, max(0, (f - 29) / 7)))  # legs give a little
        root.location = (0, 0, HOVER * (1 - fall) - dip); w_ = 1 - fall; root.rotation_quaternion = Quaternion(side, radians(1.3) * sin(f / 5) * w_) @ Quaternion(flat, radians(1.6) * sin(f / 6.5) * w_)
        key(root, 'location', f); key(root, 'rotation_quaternion', f); spin(left[max(0, min(f, COUNT))] + (speed(0) if f < 0 else 0))
        for o in blades: key(o, 'rotation_euler', f)
elif SHOT == 'anat':
    PARTS = {'gps': (gps, (0, 0, 1.75), 8, 46), 'fc': (fc, (0, 0, 1.10), 18, 56), 'companion': (comp, (0, 0, 0.50), 28, 66), 'battery': (batt, (0, 0.15, -0.66), 38, 76), 'camera': (cam, (0, -0.75, -0.22), 48, 86)}
    ANCH = {'gps': (gps, (0, 0.62, ZT + 1.1)), 'fc': (fc, (-0.2, -0.05, zf + 0.22)), 'companion': (comp, (0.42, -0.1, zc + 0.1)), 'battery': (batt, (0.28, -0.2, zb)), 'camera': (cam, (-0.1, cy - 0.2, cz)), 'motor': (arms[1], (MR - 0.05, 0, 0.42))}
    def pose(f):
        root.location = (0, 0, LIFT * seg(f, 0, 62))
        for o, to, x, y in PARTS.values(): k = seg(f, x, y); o.location = [c_ * k for c_ in to]
        k = seg(f, 60, 104)
        for ar, an in zip(arms, ANG): ar.location = (cos(an) * 0.42 * k, sin(an) * 0.42 * k, 0)
        camera(ease(f / (COUNT - 1)))
    from bpy_extras.object_utils import world_to_camera_view
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, WIDTH * 5 // 6; track = {k: [] for k in ANCH}
    for f in range(COUNT):
        pose(f); bpy.context.view_layer.update()
        for k, (o, p_) in ANCH.items(): v = world_to_camera_view(scene, co, o.matrix_world @ Vector(p_)); track[k].append([round(v.x * 100, 2), round((1 - v.y) * 100, 2)])
    os.makedirs(OUT, exist_ok=True); json.dump(track, open(os.path.join(OUT, 'anchors.json'), 'w'), separators=(',', ':'))
else: root.location = (0, 0, HOVER)
flying = SHOT in ('left', 'right', 'top', 'bottom')
if flying:
    for o in pad_objs: o.hide_render = True
for o in blades + [c_ for b_ in blades for c_ in b_.children]: o.cycles.motion_steps = 4

# ---- same bright studio as before
cards = open(os.path.join(HERE, 'cards.py'), encoding='utf8').read(); STUDIO = cards[cards.index('w = scene.world or'):cards.index('r.filepath = OUT')]
pos, tgt, lens, floor_z = (1, 1, 1), (0, 0, 0), 62, GROUND - 0.27; hero_cam = co
exec(STUDIO); co = hero_cam; scene.camera = co;  # the studio part makes its own camera: keep ours
r.resolution_y = WIDTH * 5 // 6
fl_ = next(o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] == M['floor']); fl_.hide_render = flying
c.adaptive_threshold = 0.05; c.max_bounces = 4; c.denoising_use_gpu = True; c.denoising_prefilter = 'FAST'; r.use_persistent_data = True; r.use_motion_blur = SHOT != 'anat' and SHOT != 'plates'; r.motion_blur_shutter = 0.6
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; os.makedirs(OUT, exist_ok=True)
if flying: c.samples = 18; c.denoising_quality = 'BALANCED'  # fast and motion-blurred: finer settings do not show
TIMES = [(n, n / 2) for n in range(127 if SHOT == 'takeoff' else 119)] if SHOT in ('land', 'takeoff') else [(n, n * 0.4) for n in range(198)]  # land is keyed at 30, flights at 24
for n, tm in TIMES:
    out = f'{OUT}/f{n:04d}.png'
    if os.path.exists(out): continue
    t0 = time.time(); scene.frame_set(int(tm + 1e-6), subframe=round((tm + 1e-6) % 1, 4) if (tm + 1e-6) % 1 > 1e-3 else 0.0)
    r.filepath = out; bpy.ops.render.render(write_still=True); print('FRAME', n, f'{time.time() - t0:.1f}s', flush=True)

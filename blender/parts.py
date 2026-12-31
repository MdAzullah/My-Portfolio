# Each drone part alone, close up and turning on the spot: the pictures for the part details on the website.
# blender --background --factory-startup --python-exit-code 3 --python parts.py -- <part|all> <out folder> [samples] [width] [pictures per turn]
# Writes <out>/<part>/NN.png (transparent, 0 = seen as in the anatomy film) and <out>/parts.json (where the part sits in its own picture and in the film).
import os, json, time
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'drone.py'), encoding='utf8').read()
import sys; argv = sys.argv[sys.argv.index('--') + 1:]; TURN = int(argv[4]) if len(argv) > 4 else 36
sys.argv = sys.argv[:sys.argv.index('--') + 1] + ['film', argv[1], argv[2] if len(argv) > 2 else '48', argv[3] if len(argv) > 3 else '900']
exec(src[:src.index("if VIEW == 'anatomy'")])
from bpy_extras.object_utils import world_to_camera_view
# the motor keeps a short piece of its arm
tube(arms[1], (MR - 0.98, 0, 0.21), (MR - 0.13, 0, 0.21), 0.095)
under = lambda e: [o for o in e.children_recursive if o.type in ('MESH', 'CURVE', 'FONT')]
near = lambda o: max((o.matrix_world @ Vector(c_) for c_ in o.bound_box), key=lambda v: -v.length).length
bpy.context.view_layer.update(); arm_objs = under(arms[1]); keep = []
for o in arm_objs:
    pts = [arms[1].matrix_world.inverted() @ (o.matrix_world @ Vector(c_)) for c_ in o.bound_box]
    if min(p.x for p in pts) > MR - 1.3 or 'prop' in o.parent.name or 'blade' in o.name: keep.append(o)
SETS = {'gps': under(gps), 'fc': under(fc), 'companion': under(comp), 'motor': keep, 'battery': under(batt), 'camera': under(cam)}
everything = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE', 'FONT')]
# final pose of the anatomy film, to know where each part is there
HOVER_, LIFT, G = 1.5, 0.85, -1.212
MOVE = {'gps': (gps, (0, 0, 1.75)), 'fc': (fc, (0, 0, 1.10)), 'companion': (comp, (0, 0, 0.50)), 'battery': (batt, (0, 0.15, -0.66)), 'camera': (cam, (0, -0.75, -0.22))}
cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); COL.objects.link(co); scene.camera = co; cd.lens = 62
az, el = radians(-113), radians(19); eye = Vector((cos(el) * cos(az), cos(el) * sin(az), sin(el)))
def corners(objs): return [o.matrix_world @ Vector(c_) for o in objs for c_ in o.bound_box]
def seen(objs, W, H):
    scene.render.resolution_x, scene.render.resolution_y = W, H; bpy.context.view_layer.update()
    v = [world_to_camera_view(scene, co, p) for p in corners(objs)]; x = [p.x for p in v]; y = [1 - p.y for p in v]
    return [round(100 * n, 2) for n in ((min(x) + max(x)) / 2, (min(y) + max(y)) / 2, max(x) - min(x), max(y) - min(y))]
info = {}; root.location = (0, 0, LIFT)
for o, to in MOVE.values(): o.location = to
for ar, an in zip(arms, ANG): ar.location = (cos(an) * 0.42, sin(an) * 0.42, 0)
t_ = Vector((0, 0, 1.08)); co.location = t_ + 16.6 * eye; co.rotation_euler = (t_ - co.location).to_track_quat('-Z', 'Y').to_euler()
for k, objs in SETS.items(): info[k] = {'film': seen(objs, 1000, 833)}
root.location = (0, 0, 0)
for o, _ in MOVE.values(): o.location = (0, 0, 0)
for ar in arms: ar.location = (0, 0, 0)
bpy.context.view_layer.update()
cards = open(os.path.join(HERE, 'cards.py'), encoding='utf8').read(); STUDIO = cards[cards.index('w = scene.world or'):cards.index('r.filepath = OUT')]
pos, tgt, lens, floor_z = (1, 1, 1), (0, 0, 0), 62, -3; mine = co
exec(STUDIO); co = mine; scene.camera = co
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.materials and o.data.materials[0] == M.get('floor'): o.hide_render = True
r.film_transparent = True; r.resolution_x = r.resolution_y = WIDTH; r.resolution_percentage = 100; c.samples = SAMPLES; c.adaptive_threshold = 0.03; c.max_bounces = 5; c.denoising_prefilter = 'FAST'; r.use_persistent_data = True; r.use_motion_blur = False
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
for k in (list(SETS) if argv[0] == 'all' else argv[0].split(',')):
    objs = SETS[k]; os.makedirs(f'{OUT}/{k}', exist_ok=True)
    for o in everything: o.hide_render = o not in objs
    P_ = corners(objs); mid = Vector([(min(p[i] for p in P_) + max(p[i] for p in P_)) / 2 for i in range(3)])
    if k == 'motor': hub = arms[1].matrix_world @ Vector((MR - 0.12, 0, 0.36)); mid = Vector((hub.x, hub.y, mid.z))
    rad = max((p - mid).length for p in P_) * (0.93 if k != 'motor' else 0.97)
    far = rad / sin(cd.angle / 2) * 1.02; scale = 4.2 / max(rad, 0.2)
    cd.shift_y = 0
    piv = bpy.data.objects.new('pivot', None); COL.objects.link(piv); piv.location = mid; bpy.context.view_layer.update()
    tops = {o: o.parent for o in objs}
    for o in objs: mw = o.matrix_world.copy(); o.parent = piv; o.matrix_parent_inverse = piv.matrix_world.inverted(); o.matrix_world = mw
    piv.location = (0, 0, 0.9); piv.scale = (scale * 0.4,) * 3; far *= scale * 0.4  # same size in the studio for every part, so the light fits
    co.location = piv.location + far * eye; co.rotation_euler = (piv.location - co.location).to_track_quat('-Z', 'Y').to_euler(); cd.clip_end = 500
    # as large as possible without any corner leaving the picture during the turn
    for _ in range(4):
        co.location = piv.location + far * eye; lo_x = lo_y = 1e9; hi_x = hi_y = -1e9
        for n in range(24):
            piv.rotation_euler = (0, 0, 2 * pi * n / 24); x_, y_, w_, h_ = seen(objs, WIDTH, WIDTH)
            lo_x, hi_x, lo_y, hi_y = min(lo_x, x_ - w_ / 2), max(hi_x, x_ + w_ / 2), min(lo_y, y_ - h_ / 2), max(hi_y, y_ + h_ / 2)
        cd.shift_y += (50 - (lo_y + hi_y) / 2) / 100
        far *= max(hi_x - 50, 50 - lo_x, (hi_y - lo_y) / 2) / 47.5
    co.location = piv.location + far * eye; piv.rotation_euler = (0, 0, 0)
    info[k]['own'] = seen(objs, WIDTH, WIDTH)
    json.dump(info, open(f'{OUT}/parts.json', 'w'))
    for n in range(TURN):
        f = f'{OUT}/{k}/{n:02d}.png'
        if os.path.exists(f): continue
        piv.rotation_euler = (0, 0, 2 * pi * n / TURN); t0 = time.time(); r.filepath = f; bpy.ops.render.render(write_still=True); print('FRAME', k, n, f'{time.time() - t0:.1f}s', flush=True)

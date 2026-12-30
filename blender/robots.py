# Live robots for the website: builds one, saves it as .glb with named joints, and renders a preview.
# blender --background --factory-startup --python-exit-code 3 --python robots.py -- <dog|arm|drone> <preview.png> [samples] [width]
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'drone.py'), encoding='utf8').read()
MARK = '# ------------------------------------------------------------------ drone\n'
exec(src[:src.index(MARK)])
KIND = VIEW

def limb(mat, parent, r1, r2, L, thick, loc=(0, 0, 0), plane='YZ', bevel=0.03, down=True):
    """Tapered link with round ends, from the origin to L, flat in the given plane."""
    n = 20; sgn = -1 if down else 1; pts = []
    a0 = math.asin((r1 - r2) / L)
    for i in range(n + 1): t = a0 + (pi - 2 * a0) * i / n; pts.append((r1 * cos(t), r1 * sin(t)))
    for i in range(n + 1): t = pi - a0 + (pi + 2 * a0) * i / n; pts.append((r2 * cos(t), -L + r2 * sin(t)))
    bm = bmesh.new(); vs = []
    for s in (-thick / 2, thick / 2):
        vs.append([bm.verts.new((s, u, v if down else -v) if plane == 'YZ' else (u, s, v if down else -v)) for u, v in pts])
    k = len(pts)
    bm.faces.new(vs[0]); bm.faces.new(vs[1])
    for i in range(k): bm.faces.new((vs[0][i], vs[0][(i + 1) % k], vs[1][(i + 1) % k], vs[1][i]))
    return put(bm, mat, parent, loc, bevel=bevel)
X, Y = (0, pi / 2, 0), (pi / 2, 0, 0)  # cylinder axes

if KIND == 'dog':
    KEEP = ['dog', 'head'] + [f'{j}{l}' for j in ('hip', 'thigh', 'calf') for l in ('FL', 'FR', 'BL', 'BR')]
    root = group('dog'); LT = LC = 1.05
    # body: shell, spine rail, side panels, handles, battery door
    box('anod', root, (0.98, 3.0, 0.56), (0, 0, 0), bevel=0.16)
    box('white', root, (0.86, 2.3, 0.2), (0, 0.02, 0.25), bevel=0.09)
    box('black', root, (0.34, 2.05, 0.06), (0, 0.05, 0.36), bevel=0.02)
    for y in (-0.75, 0.0, 0.8): box('steel', root, (0.22, 0.05, 0.02), (0, y, 0.395), bevel=0.005)
    for sx in (-1, 1):
        box('dark', root, (0.03, 1.35, 0.3), (sx * 0.49, 0.02, -0.02), bevel=0.012); box('orange', root, (0.012, 1.0, 0.035), (sx * 0.509, 0.02, 0.07), bevel=0.004)
        for k in range(7): box('chip', root, (0.012, 0.09, 0.02), (sx * 0.508, -0.3 + k * 0.1, -0.08), bevel=0)
        tube(root, (sx * 0.3, -1.0, 0.44), (sx * 0.3, 1.05, 0.44), 0.03)
        for y in (-0.95, 1.0): cyl('anod', root, 0.028, 0.14, (sx * 0.3, y, 0.38), bevel=0.004)
    for sy in (-1, 1): box('dark', root, (0.72, 0.12, 0.44), (0, sy * 1.5, 0), bevel=0.05)
    # LiDAR and antennas on the back
    cyl('anod', root, 0.2, 0.05, (0, -0.95, 0.43), bevel=0.01); lathe('black', root, [(0, 0), (0.18, 0), (0.185, 0.02), (0.185, 0.17), (0.16, 0.2), (0, 0.205)], (0, -0.95, 0.455)); lathe('glass', root, [(0.187, 0.05), (0.189, 0.06), (0.189, 0.12), (0.187, 0.13)], (0, -0.95, 0.455))
    box('black', root, (0.42, 0.5, 0.12), (0, 0.55, 0.44), bevel=0.03); box('orangeA', root, (0.2, 0.2, 0.01), (0, 0.55, 0.503), bevel=0.003)
    for sx in (-1, 1): cyl('rubber', root, 0.018, 0.34, (sx * 0.15, 0.85, 0.62), (0.15, 0, 0), 0.006)
    # head: sensor face with stereo cameras and lamp bar
    head = group('head', root, (0, -1.55, 0.06))
    cyl('anod', head, 0.17, 0.5, (0, -0.02, 0), X, 0.02)
    box('anod', head, (0.66, 0.46, 0.42), (0, -0.26, 0.04), bevel=0.12); box('glass', head, (0.54, 0.03, 0.26), (0, -0.487, 0.05), bevel=0.012)
    for sx in (-1, 1): cyl('steel', head, 0.066, 0.03, (sx * 0.16, -0.5, 0.06), Y, 0.006); cyl('glass', head, 0.052, 0.036, (sx * 0.16, -0.502, 0.06), Y, 0.006); cyl('label', head, 0.012, 0.004, (sx * 0.16 - 0.015, -0.522, 0.078), Y)
    box('ledO', head, (0.3, 0.02, 0.016), (0, -0.5, -0.04), bevel=0.003) if 'ledO' in M else None
    box('orange', head, (0.67, 0.06, 0.03), (0, -0.2, 0.245), bevel=0.01)
    for l, sx, y in (('FL', 1, -1.12), ('FR', -1, -1.12), ('BL', 1, 1.12), ('BR', -1, 1.12)):
        hip = group(f'hip{l}', root, (sx * 0.42, y, -0.04))
        cyl('anod', hip, 0.25, 0.46, (0, 0, 0), Y, 0.03); cyl('orangeA', hip, 0.252, 0.03, (0, -0.14 if y < 0 else 0.14, 0), Y, 0.006)
        thigh = group(f'thigh{l}', hip, (sx * 0.34, 0, 0))
        cyl('anod', thigh, 0.27, 0.26, (0, 0, 0), X, 0.03); cyl('dark', thigh, 0.2, 0.03, (sx * 0.14, 0, 0), X, 0.01); lathe('orangeA', thigh, [(0.205, 0), (0.225, 0), (0.225, 0.012), (0.205, 0.012)], (sx * 0.13, 0, 0), (0, sx * pi / 2, 0))
        for k in range(6): cyl('steel', thigh, 0.018, 0.02, (sx * 0.155, 0.155 * cos(k * pi / 3), 0.155 * sin(k * pi / 3)), X, 0.003, 12)
        limb('white', thigh, 0.24, 0.15, LT, 0.15, (sx * 0.03, 0, 0), bevel=0.045); limb('dark', thigh, 0.12, 0.07, LT * 0.62, 0.02, (sx * 0.107, 0, -0.27), bevel=0.006)
        calf = group(f'calf{l}', thigh, (sx * 0.03, 0, -LT))
        cyl('anod', calf, 0.15, 0.2, (0, 0, 0), X, 0.02); cyl('orangeA', calf, 0.08, 0.212, (0, 0, 0), X, 0.004)
        limb('anod', calf, 0.115, 0.06, LC - 0.06, 0.11, bevel=0.03)
        lathe('rubber', calf, [(0, -0.115)] + [(0.115 * sin(t), -0.115 * cos(t)) for t in [k * pi / 14 for k in range(1, 12)]] + [(0.06, 0.12), (0, 0.12)], (0, 0, -LC + 0.03), n=32)
    pos, tgt, lens, floor_z = (-6.5, -8.0, 2.6), (0, 0, -0.55), 62, -1.9
    def pose():
        for l in ('FL', 'FR', 'BL', 'BR'): bpy.data.objects[f'thigh{l}'].rotation_euler[0] = radians(-38 + (8 if l in 'FLBR' else -6)); bpy.data.objects[f'calf{l}'].rotation_euler[0] = radians(72)
    DEC = 0.5
elif KIND == 'arm':
    KEEP = ['arm', 'turret', 'upper', 'fore', 'hand', 'fingerA', 'fingerB', 'thumb']
    L = 3.0; root = group('arm')
    cyl('anod', root, 0.95, 0.12, (0, 0, 0.06), bevel=0.02, n=96)
    for k in range(8): screw(root, 0.82 * cos(k * pi / 4 + 0.2), 0.82 * sin(k * pi / 4 + 0.2), 0.12, 0.05)
    lathe('white', root, [(0.72, 0.12), (0.70, 0.2), (0.62, 0.34), (0.6, 0.6), (0, 0.6)], n=96)
    tur = group('turret', root, (0, 0, 0.6))
    lathe('orangeA', tur, [(0, 0), (0.605, 0), (0.615, 0.01), (0.615, 0.05), (0.605, 0.06), (0, 0.06)], n=96)
    lathe('white', tur, [(0.59, 0.06), (0.59, 0.32), (0.5, 0.42), (0, 0.42)], n=96)
    for sy in (-1, 1): limb('white', tur, 0.42, 0.42, 0.55, 0.16, (0, sy * 0.40, 0.85), 'XZ', 0.05)
    cyl('dark', tur, 0.3, 1.02, (0, 0, 0.85), Y, 0.03); 
    for sy in (-1, 1): lathe('orangeA', tur, [(0.31, 0), (0.34, 0), (0.34, 0.02), (0.31, 0.02)], (0, sy * 0.485, 0.85), (-sy * pi / 2, 0, 0), n=72)
    up = group('upper', tur, (0, 0, 0.85))
    cyl('anod', up, 0.40, 0.58, (0, 0, 0), Y, 0.04); limb('white', up, 0.36, 0.27, L, 0.42, (0, 0, 0), 'XZ', 0.1, False)
    for sy in (-1, 1): limb('dark', up, 0.17, 0.12, L * 0.62, 0.02, (0, sy * 0.213, 0.55), 'XZ', 0.006, False); box('orange', up, (0.05, 0.012, 0.9), (0, sy * 0.228, 1.45), bevel=0.004)
    wire(up, [(-0.3, 0.12, 0.3), (-0.46, 0.14, 0.9), (-0.42, 0.14, 1.9), (-0.28, 0.12, 2.7)], 0.05, 'rubber')
    fo = group('fore', up, (0, 0, L))
    cyl('anod', fo, 0.36, 0.72, (0, 0, 0), Y, 0.04); cyl('dark', fo, 0.24, 0.76, (0, 0, 0), Y, 0.02)
    for sy in (-1, 1): lathe('orangeA', fo, [(0.25, 0), (0.28, 0), (0.28, 0.02), (0.25, 0.02)], (0, sy * 0.358, 0), (-sy * pi / 2, 0, 0), n=72)
    limb('white', fo, 0.29, 0.19, L, 0.36, (0, 0, 0), 'XZ', 0.09, False)
    for sy in (-1, 1): limb('dark', fo, 0.13, 0.08, L * 0.6, 0.02, (0, sy * 0.183, 0.6), 'XZ', 0.006, False)
    wire(fo, [(-0.24, 0.1, 0.25), (-0.36, 0.12, 0.9), (-0.32, 0.12, 2.0), (-0.18, 0.1, 2.8)], 0.04, 'rubber')
    hand = group('hand', fo, (0, 0, L))  # points down when its rotation cancels the arm
    cyl('anod', hand, 0.25, 0.5, (0, 0, 0), Y, 0.03); cyl('orangeA', hand, 0.13, 0.52, (0, 0, 0), Y, 0.01)
    cyl('dark', hand, 0.2, 0.26, (0, 0, -0.27), bevel=0.02); lathe('orangeA', hand, [(0.2, 0), (0.215, 0.01), (0.215, 0.04), (0.2, 0.05)], (0, 0, -0.32))
    box('anod', hand, (0.86, 0.40, 0.2), (0, 0, -0.48), bevel=0.05)
    for name, x, y in (('fingerA', -0.27, -0.17), ('fingerB', 0.27, -0.17), ('thumb', 0, 0.17)):
        f = group(name, hand, (x, y, -0.56)); s = 1 if y < 0 else -1
        cyl('steel', f, 0.06, 0.2, (0, 0, 0), X, 0.008); box('white', f, (0.15, 0.09, 0.34), (0, -s * 0.03, -0.17), bevel=0.03)
        cyl('orangeA', f, 0.05, 0.17, (0, -s * 0.03, -0.35), X, 0.008); box('anod', f, (0.14, 0.08, 0.3), (0, -s * 0.03, -0.5), bevel=0.03); box('rubber', f, (0.12, 0.03, 0.22), (0, s * 0.02, -0.53), bevel=0.01)
    pos, tgt, lens, floor_z = (3.5, -14.0, 4.6), (0.9, 0, 2.4), 52, 0.0
    def pose():
        bpy.data.objects['upper'].rotation_euler[1] = radians(-18); bpy.data.objects['fore'].rotation_euler[1] = radians(118); bpy.data.objects['hand'].rotation_euler[1] = radians(-100)
    DEC = 0.5
else:
    rest = src[src.index(MARK):src.index("if VIEW == 'anatomy'")]
    exec(rest)
    KEEP = ['drone'] + [f'prop{i}' for i in range(4)]
    pos, tgt, lens, floor_z = (-5.6, -11.2, 4.6), (0, 0, 0.0), 62, -1.22
    def pose(): pass
    DEC = 0.22

# ---- one mesh per joint and material, so the browser draws little
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
keep = [bpy.data.objects[k] for k in KEEP]; bins = {}; olds = []
for o in list(bpy.data.objects):
    if o.type not in ('MESH', 'CURVE', 'FONT'): continue
    if o.type == 'CURVE' and o.data.materials[0].name == 'copper': olds.append(o); continue  # too fine to see at this size
    j = o
    while j not in keep: j = j.parent
    ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev, depsgraph=dg); mat = o.data.materials[0]
    me.transform(j.matrix_world.inverted() @ o.matrix_world)
    bins.setdefault((j.name, mat.name), bmesh.new()).from_mesh(me); olds.append(o)
for o in olds: bpy.data.objects.remove(o)
for o in keep:  # joints hang directly from joints
    p_ = o.parent
    while p_ and p_ not in keep: p_ = p_.parent
    mw = o.matrix_world.copy(); o.parent = p_; o.matrix_parent_inverse = Matrix(); o.matrix_local = (p_.matrix_world.inverted() @ mw) if p_ else mw
    bpy.context.view_layer.update()
for o in list(bpy.data.objects):
    if o.type == 'EMPTY' and o not in keep: bpy.data.objects.remove(o)
for (j, mn), bm in bins.items():
    me = bpy.data.meshes.new(f'{j}_{mn}'); bm.to_mesh(me); bm.free()
    for f in me.polygons: f.material_index = 0
    me.materials.clear(); me.materials.append(bpy.data.materials[mn]); o = bpy.data.objects.new(me.name, me); COL.objects.link(o); o.parent = bpy.data.objects[j]
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = DEC if mn not in ('steel', 'alu') else DEC * 0.6
for m in bpy.data.materials:  # the browser gets plain colours: drop the Blender-only textures
    if not m.node_tree: continue
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b:
        for l in [l for l in m.node_tree.links if l.to_node == b]: m.node_tree.links.remove(l)
        if m.name.startswith('carbon'): b.inputs['Base Color'].default_value = (0.022, 0.023, 0.026, 1); b.inputs['Roughness'].default_value = 0.5; b.inputs['Coat Weight'].default_value = 0; b.inputs['Anisotropic'].default_value = 0
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'robots', f'{KIND}.glb'), export_format='GLB', export_apply=True, export_yup=True, export_texcoords=False, export_animations=False, export_cameras=False, export_lights=False)
dg = bpy.context.evaluated_depsgraph_get(); print('TRIS', KIND, sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.evaluated_get(dg).data.polygons), 'meshes', len(bins), flush=True)
pose()
cards = open(os.path.join(HERE, 'cards.py'), encoding='utf8').read()
exec(cards[cards.index('w = scene.world or'):])

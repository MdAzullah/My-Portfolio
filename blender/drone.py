# Builds the portfolio drone and renders one view of it.
# blender --background --factory-startup --python-exit-code 3 --python drone.py -- <hero|close|anatomy|film> <out.png, or out folder/ for film> [samples] [width] [save.blend]
# Scale: 1 unit = 100 mm. Front of the drone is -Y, up is +Z.
import sys, math, bpy, bmesh
from mathutils import Vector, Matrix
from math import sin, cos, pi, radians

a = sys.argv[sys.argv.index('--') + 1:]
VIEW, OUT = a[0], a[1]
SAMPLES = int(a[2]) if len(a) > 2 else 96
WIDTH = int(a[3]) if len(a) > 3 else 1600
SAVE = a[4] if len(a) > 4 and a[4] != '-' else None
FRAMES = [int(x) for x in a[5].split('-')] if len(a) > 5 else [0, 143]  # film only: first-last, optional step

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene
COL = scene.collection

# ------------------------------------------------------------------ materials
def principled(name, color, rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m, b

def grain(m, b, scale, strength, rough_var=0.0):
    """Fine surface grain, so plastics and metals do not look computer-perfect."""
    t = m.node_tree
    tc = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); bp = t.nodes.new('ShaderNodeBump')
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 4
    bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = 0.004
    t.links.new(tc.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs[0], bp.inputs['Height'])
    t.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if rough_var:
        r = b.inputs['Roughness'].default_value
        n2 = t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 3
        mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = r - rough_var; mr.inputs['To Max'].default_value = r + rough_var
        t.links.new(tc.outputs['Object'], n2.inputs['Vector']); t.links.new(n2.outputs[0], mr.inputs['Value']); t.links.new(mr.outputs[0], b.inputs['Roughness'])

WEAVE = 42  # tows per unit
def carbon(name, uv):
    """2/2 twill carbon fibre under clear lacquer."""
    m, b = principled(name, (0.02, 0.02, 0.022), 0.38, 0.0, Coat_Weight=0.8, Coat_Roughness=0.09, Anisotropic=0.6)
    t = m.node_tree; N = t.nodes; L = t.links
    def math_(op, x, y=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((x, y)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['UV' if uv else 'Object'], sep.inputs[0])
    u, v = sep.outputs[0], sep.outputs[1]
    if not uv: u, v = math_('MULTIPLY', math_('ADD', u, v), 0.7071), math_('MULTIPLY', math_('SUBTRACT', u, v), 0.7071)
    u, v = math_('MULTIPLY', u, WEAVE), math_('MULTIPLY', v, WEAVE)
    warp = math_('LESS_THAN', math_('FLOORED_MODULO', math_('SUBTRACT', math_('FLOOR', u), math_('FLOOR', v)), 4), 2)
    hu, hv = math_('ABSOLUTE', math_('SINE', math_('MULTIPLY', u, pi))), math_('ABSOLUTE', math_('SINE', math_('MULTIPLY', v, pi)))
    h = math_('ADD', math_('MULTIPLY', warp, hu), math_('MULTIPLY', math_('SUBTRACT', 1, warp), hv))
    ramp = N.new('ShaderNodeMapRange'); L.new(warp, ramp.inputs['Value']); ramp.inputs['To Min'].default_value = 0.010; ramp.inputs['To Max'].default_value = 0.042
    rgb = N.new('ShaderNodeCombineColor')
    for i in range(3): L.new(ramp.outputs[0], rgb.inputs[i])
    L.new(rgb.outputs[0], b.inputs['Base Color'])
    L.new(math_('MULTIPLY', warp, 0.25), b.inputs['Anisotropic Rotation'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.004
    L.new(h, bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

M = {}
def add(key, *args, g=None, **kw):
    m, b = principled(key, *args, **kw)
    if g: grain(m, b, *g)
    M[key] = m
M['carbon'] = carbon('carbon', False)
M['carbonT'] = carbon('carbonT', True)
add('black', (0.018, 0.018, 0.02), 0.48, g=(90, 0.35, 0.06))
add('dark', (0.05, 0.052, 0.056), 0.55, g=(90, 0.35, 0.06))
add('rubber', (0.012, 0.012, 0.012), 0.85, g=(60, 0.6))
add('anod', (0.035, 0.037, 0.042), 0.3, 1.0, g=(160, 0.15, 0.05))
add('alu', (0.62, 0.63, 0.65), 0.27, 1.0, g=(160, 0.12, 0.05))
add('steel', (0.45, 0.45, 0.46), 0.2, 1.0)
add('orangeA', (0.85, 0.16, 0.015), 0.28, 1.0, g=(160, 0.12, 0.04))
add('orange', (0.74, 0.085, 0.004), 0.42, Coat_Weight=0.25, Coat_Roughness=0.2, g=(80, 0.12))
add('copper', (0.80, 0.30, 0.13), 0.24, 1.0)
add('gold', (0.85, 0.58, 0.22), 0.25, 1.0)
add('white', (0.72, 0.73, 0.73), 0.38, Coat_Weight=0.25, g=(80, 0.12, 0.04))
add('pcb', (0.008, 0.06, 0.032), 0.35, Coat_Weight=0.5)
add('chip', (0.014, 0.014, 0.016), 0.42)
add('red', (0.5, 0.012, 0.008), 0.42)
add('yellow', (0.8, 0.46, 0.02), 0.42)
add('blue', (0.05, 0.10, 0.17), 0.4)
add('label', (0.74, 0.74, 0.72), 0.5)
add('glass', (0.01, 0.012, 0.02), 0.03, Coat_Weight=1.0, Coat_Roughness=0.01, Specular_IOR_Level=0.9)
add('ledG', (0.02, 0.6, 0.2), 0.3, Emission_Color=(0.05, 1, 0.3, 1), Emission_Strength=6)
add('ledR', (0.7, 0.02, 0.02), 0.3, Emission_Color=(1, 0.05, 0.02, 1), Emission_Strength=6)

# ------------------------------------------------------------------ geometry
def group(name, parent=None, loc=(0, 0, 0), rz=0):
    e = bpy.data.objects.new(name, None); COL.objects.link(e)
    e.location = loc; e.rotation_euler[2] = rz; e.parent = parent
    return e

def put(bm, mat, parent, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, segs=3, name='p'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=radians(32))
    me.materials.append(M[mat])
    o = bpy.data.objects.new(name, me); COL.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o.parent = parent
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = segs; b.limit_method = 'ANGLE'; b.angle_limit = radians(32); b.harden_normals = True
    return o

def box(mat, parent, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.012):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return put(bm, mat, parent, loc, rot, bevel)

def cyl(mat, parent, r, h, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, n=48, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    return put(bm, mat, parent, loc, rot, bevel, 2)

def lathe(mat, parent, prof, loc=(0, 0, 0), rot=(0, 0, 0), n=72, bevel=0.0):
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z)) for i in range(n)] if r > 1e-6 else [bm.verts.new((0, 0, z))])
    for A, B in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = [A[i], A[j], B[j], B[i]] if len(A) > 1 and len(B) > 1 else [A[0], B[j], B[i]] if len(B) > 1 else [A[i], A[j], B[0]]
            bm.faces.new(f)
    return put(bm, mat, parent, loc, rot, bevel, 2)

def tube(parent, p, q, r, wall=0.012, mat='carbonT', n=40):
    """Hollow tube from p to q with weave coordinates around and along it."""
    p, q = Vector(p), Vector(q); L = (q - p).length
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('uv')
    ring = lambda rr, z: [bm.verts.new((rr * cos(2 * pi * i / n), rr * sin(2 * pi * i / n), z)) for i in range(n)]
    around = max(1, round(2 * pi * r * WEAVE / 4)) * 4 / WEAVE  # whole number of weave repeats
    R = [ring(r, 0), ring(r, L), ring(r - wall, L), ring(r - wall, 0)]
    for k in range(4):
        A, B = R[k], R[(k + 1) % 4]
        for i in range(n):
            j = (i + 1) % n; f = bm.faces.new((A[i], A[j], B[j], B[i]))
            za, zb = A[0].co.z, B[0].co.z
            for lp, c in zip(f.loops, ((i, za), (i + 1, za), (i + 1, zb), (i, zb))): lp[uv].uv = (c[0] / n * around, c[1])
    return put(bm, mat, parent, p, (q - p).to_track_quat('Z', 'X').to_euler())

def wire(parent, pts, r, mat):
    cu = bpy.data.curves.new('w', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.resolution_u = 10; cu.use_fill_caps = True
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for b, c in zip(s.bezier_points, pts): b.co = c; b.handle_left_type = b.handle_right_type = 'AUTO'
    cu.materials.append(M[mat]); o = bpy.data.objects.new('wire', cu); COL.objects.link(o); o.parent = parent
    return o

def plate(parent, outline, holes, z, th, mat='carbon'):
    """Flat machined plate with real cut-outs and a small chamfer."""
    cu = bpy.data.curves.new('plate', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = th / 2 - 0.006; cu.bevel_depth = 0.006; cu.bevel_resolution = 1; cu.offset = -0.006
    for loop in [outline] + holes:
        s = cu.splines.new('POLY'); s.points.add(len(loop) - 1); s.use_cyclic_u = True
        for pt, c in zip(s.points, loop): pt.co = (c[0], c[1], 0, 1)
    cu.materials.append(M[mat]); o = bpy.data.objects.new('plate', cu); COL.objects.link(o); o.location = (0, 0, z); o.parent = parent
    return o

def rounded(pts, r, n=6):
    """Polygon with rounded corners."""
    out = []; k = len(pts)
    for i in range(k):
        P, A, B = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % k])
        a_, b_ = P + (A - P).normalized() * r, P + (B - P).normalized() * r
        for j in range(n + 1):
            t = j / n; out.append(tuple(a_ * (1 - t) ** 2 + P * 2 * t * (1 - t) + b_ * t * t))
    return out
circle = lambda x, y, r, n=24: [(x + r * cos(2 * pi * i / n), y + r * sin(2 * pi * i / n)) for i in range(n)]
rect = lambda x, y, w, h, r=0.05: rounded([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)], r)

def screw(parent, x, y, z, r=0.034, mat='steel', up=1):
    """Socket-head cap screw with a hex recess."""
    h = r * 1.1
    prof = [(0, 0), (r, 0), (r, h * 0.8), (r * 0.88, h), (r * 0.52, h), (r * 0.52, h * 0.35), (0, h * 0.35)]
    lathe(mat, parent, prof, (x, y, z), (0 if up > 0 else pi, 0, 0), n=24)
    lathe(mat, parent, [(r * 0.56, h * 1.002), (r * 0.46, h * 0.98), (r * 0.46, h * 0.4)], (x, y, z), (0 if up > 0 else pi, 0, 0.3), n=6)

# ------------------------------------------------------------------ drone
root = group('drone')
frame = group('frame', root); gps = group('gps', root); fc = group('fc', root); comp = group('companion', root)
batt = group('battery', root); cam = group('camera', root)
ZB, ZT, TH = 0.0, 0.42, 0.03  # lower and upper plate heights
MR = 2.5                       # motor distance from the centre
ANG = [radians(d) for d in (45, 135, 225, 315)]

oct_ = lambda w, h, c: [(-w, -h + c), (-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c)]
corner = [circle(sx * 0.62, sy * 0.62, 0.075) for sx in (-1, 1) for sy in (-1, 1)]
slots = [rect(sx * 0.72, 0, 0.10, 0.62) for sx in (-1, 1)] + [rect(0, sy * 0.74, 0.62, 0.10) for sy in (-1, 1)]
plate(frame, rounded(oct_(0.95, 0.95, 0.42), 0.09), corner + slots + [rect(0, 0, 0.5, 0.7, 0.1)], ZB, TH)
plate(frame, rounded(oct_(0.90, 0.90, 0.40), 0.09), corner + slots, ZT, TH)
# standoffs between the plates
for x, y in ((0.84, 0.2), (0.84, -0.2), (-0.84, 0.2), (-0.84, -0.2), (0.2, 0.84), (-0.2, 0.84), (0.2, -0.84), (-0.2, -0.84)):
    cyl('orangeA', frame, 0.036, ZT - ZB - TH, (x, y, (ZT + ZB) / 2), n=6, bevel=0.004)
    screw(frame, x, y, ZT + TH / 2); screw(frame, x, y, ZB - TH / 2, up=-1)
# power distribution board and speed controllers in the gap
box('pcb', frame, (0.66, 0.66, 0.018), (0, 0, 0.06), bevel=0.004)
for sx in (-1, 1):
    for sy in (-1, 1):
        box('chip', frame, (0.15, 0.2, 0.05), (sx * 0.19, sy * 0.18, 0.09), bevel=0.008)
        box('alu', frame, (0.12, 0.17, 0.05), (sx * 0.19, sy * 0.18, 0.135), bevel=0.006)
        cyl('gold', frame, 0.022, 0.03, (sx * 0.29, sy * 0.28, 0.08))
cyl('chip', frame, 0.06, 0.2, (0, 0.28, 0.17), bevel=0.01); cyl('alu', frame, 0.05, 0.004, (0, 0.28, 0.272))

def blade_mesh(R, cw):
    """Two twisted aerofoil blades joined at the hub."""
    bm = bmesh.new(); NS, NP = 60, 22
    for side in (0, 1):
        rings = []
        for i in range(NS + 1):
            t = 1 - (1 - i / NS) ** 1.5; r = 0.07 + (R - 0.07) * t
            c = 0.115 + 0.19 * sin(pi * min(1, t / 0.62) / 2) ** 1.5 if t < 0.62 else 0.305 - 0.15 * ((t - 0.62) / 0.38) ** 1.4
            if t > 0.90: c *= math.sqrt(max(0.004, 1 - ((t - 0.90) / 0.10) ** 2))  # round tip
            tw = radians(30 - 23 * t ** 0.7); th = 0.20 - 0.12 * min(1, t * 2.2)
            ring = []
            for k in range(NP):
                ph = 2 * pi * k / NP; x = (cos(ph) + 1) / 2
                yt = th * 2.6 * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
                z = 0.05 * 4 * x * (1 - x) + (yt if ph < pi else -yt)
                px, pz = (x - 0.36 + 0.10 * t * t) * c, z * c
                X, Z = px * cos(tw) + pz * sin(tw), -px * sin(tw) + pz * cos(tw)
                if cw: X = -X
                v = Vector((X, r, Z + 0.045 * t * t))
                if side: v.x, v.y = -v.x, -v.y
                ring.append(bm.verts.new(v))
            rings.append(ring)
        for A, B in zip(rings, rings[1:]):
            for k in range(NP): bm.faces.new((A[k], A[(k + 1) % NP], B[(k + 1) % NP], B[k]))
        bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    return bm

arms, props = [], []
for i, an in enumerate(ANG):
    arm = group(f'arm{i}', root, (0, 0, 0), an); arms.append(arm); front = i >= 2
    za = 0.21
    tube(arm, (0.42, 0, za), (MR - 0.13, 0, za), 0.095)
    # clamps that hold the tube between the plates
    for x in (0.62, 0.95):
        box('anod', arm, (0.13, 0.30, 0.355), (x, 0, za), bevel=0.02)
        for sy in (-1, 1): screw(arm, x, sy * 0.115, ZT + TH / 2 if x < 0.9 else za + 0.178, 0.03)
    # motor mount: collar, plate and screws
    cyl('anod', arm, 0.118, 0.24, (MR - 0.2, 0, za), (0, pi / 2, 0), bevel=0.012)
    cyl('orangeA', arm, 0.122, 0.035, (MR - 0.35, 0, za), (0, pi / 2, 0), bevel=0.008)
    cyl('anod', arm, 0.215, 0.05, (MR, 0, za + 0.09), bevel=0.012, n=64)
    box('anod', arm, (0.26, 0.17, 0.17), (MR - 0.06, 0, za), bevel=0.03)
    zm = za + 0.115
    # motor: base, stator with copper windings, magnets, spoked bell
    lathe('anod', arm, [(0, 0), (0.20, 0), (0.205, 0.012), (0.19, 0.05), (0.12, 0.062), (0, 0.062)], (MR, 0, zm))
    cyl('dark', arm, 0.085, 0.2, (MR, 0, zm + 0.12))
    for k in range(12):
        g = group('st', arm, (MR, 0, zm + 0.108), 2 * pi * k / 12)
        box('copper', g, (0.075, 0.062, 0.088), (0.142, 0, 0), bevel=0.02)
        for w in range(6): wire(g, [(0.112 + w * 0.0125, 0.034 * cos(q), 0.046 * sin(q)) for q in [pi * j / 4 for j in range(9)]], 0.0066, 'copper')
        box('steel', g, (0.012, 0.078, 0.026), (0.184, 0, 0), bevel=0.003)
    rot = group(f'rotor{i}', arm, (MR, 0, zm)); props.append(rot)
    lathe('anod', rot, [(0.196, 0.148), (0.215, 0.148), (0.219, 0.154), (0.219, 0.215), (0.205, 0.243), (0.17, 0.258), (0.165, 0.245), (0.196, 0.215), (0.196, 0.148)], n=96)
    lathe('orangeA' if front else 'alu', rot, [(0.2195, 0.198), (0.222, 0.2), (0.222, 0.214), (0.2185, 0.217)], n=96)
    for k in range(14):
        an2 = 2 * pi * k / 14; box('steel', rot, (0.012, 0.074, 0.06), (0.192 * cos(an2), 0.192 * sin(an2), 0.182), (0, 0, an2), 0.002)
    for k in range(7):
        an2 = 2 * pi * k / 7; box('anod', rot, (0.13, 0.036, 0.022), (0.115 * cos(an2), 0.115 * sin(an2), 0.247), (0, 0.06, an2), 0.007)
    lathe('anod', rot, [(0, 0.23), (0.07, 0.23), (0.07, 0.262), (0.062, 0.27), (0, 0.27)])
    # propeller, washer and lock nut
    cw = i % 2 == 1
    p = group(f'prop{i}', rot, (0, 0, 0.315), radians((28, 118, 8, 42)[i]) - an)
    put(blade_mesh(1.27, cw), 'orange' if front else 'black', p, name='blade')
    lathe('orange' if front else 'black', p, [(0.03, -0.045), (0.088, -0.045), (0.095, -0.035), (0.095, 0.03), (0.086, 0.042), (0.03, 0.042)])
    cyl('alu', p, 0.07, 0.014, (0, 0, 0.05), bevel=0.003)
    cyl('anod', p, 0.052, 0.055, (0, 0, 0.083), n=6, bevel=0.006)
    lathe('steel', p, [(0.026, 0.05), (0.026, 0.145), (0.018, 0.155), (0, 0.155)], n=24)
    # phase wires run from the motor into the tube
    for k, m in enumerate(('red', 'yellow', 'rubber')):
        y = (k - 1) * 0.045
        wire(arm, [(MR - 0.17, y, zm + 0.03), (MR - 0.27, y * 1.3, zm + 0.075), (MR - 0.42, y * 1.2, za + 0.135), (MR - 0.60, y, za + 0.108), (MR - 0.95, y, za + 0.106)], 0.0165, m)
    for x in (MR - 0.62, MR - 0.92): cyl('rubber', arm, 0.112, 0.03, (x, 0, za + 0.008), (0, pi / 2, 0), bevel=0.006)
    cyl('ledR' if front else 'ledG', arm, 0.03, 0.02, (MR, 0, za - 0.095))

def text(parent, body, size, loc, rot, mat):
    cu = bpy.data.curves.new('text', 'FONT'); cu.body = body; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = 0.001
    cu.materials.append(M[mat]); o = bpy.data.objects.new('text', cu); COL.objects.link(o); o.location = loc; o.rotation_euler = rot; o.parent = parent
# motor numbers in ArduPilot order, read from the front
for an, n in zip(ANG, (2, 4, 1, 3)): text(frame, str(n), 0.13, (0.75 * cos(an) * 0.86, 0.75 * sin(an) * 0.86, ZT + TH / 2 + 0.002), (0, 0, 0), 'label')
# battery lead from the plug up to the power board
for sx, m in ((-1, 'red'), (1, 'rubber')): wire(frame, [(0.10 + sx * 0.035, -0.62, -0.10), (0.12 + sx * 0.035, -0.56, -0.02), (0.08 + sx * 0.05, -0.34, 0.06), (0.05 + sx * 0.05, -0.28, 0.085)], 0.028, m)

# landing gear
for sx in (-1, 1):
    foot = -1.12
    for y in (-0.42, 0.42):
        tube(frame, (sx * 0.50, y, -0.03), (sx * 1.02, y * 1.05, foot), 0.05)
        d = Vector((sx * 0.52, 0, foot)).normalized()
        cyl('anod', frame, 0.072, 0.17, (sx * 0.53, y, -0.10), d.to_track_quat('Z', 'X').to_euler(), 0.01)
        box('anod', frame, (0.2, 0.2, 0.035), (sx * 0.51, y, -0.033), bevel=0.01)
        for q in (-1, 1): screw(frame, sx * 0.51 + q * 0.075, y + 0.075, -0.05, 0.022, up=-1)
        box('anod', frame, (0.13, 0.15, 0.13), (sx * 1.02, y * 1.05, foot + 0.02), bevel=0.03)
    tube(frame, (sx * 1.02, -1.05, foot), (sx * 1.02, 1.05, foot), 0.05)
    for y in (-0.86, 0.86): cyl('rubber', frame, 0.092, 0.42, (sx * 1.02, y, foot), (pi / 2, 0, 0), 0.03)

# companion computer: board, heatsink, ports, header pins
zc = ZT + 0.11
for sx in (-1, 1):
    for sy in (-1, 1):
        cyl('gold', comp, 0.026, 0.09, (sx * 0.37, sy * 0.24, zc - 0.052), n=6); screw(comp, sx * 0.37, sy * 0.24, zc + 0.01, 0.026)
box('pcb', comp, (0.86, 0.58, 0.018), (0, 0, zc), bevel=0.004)
box('alu', comp, (0.27, 0.27, 0.025), (-0.08, 0, zc + 0.032), bevel=0.004)
for k in range(9): box('alu', comp, (0.012, 0.27, 0.075), (-0.2 + k * 0.03, 0, zc + 0.08), bevel=0.002)
for y, w in ((-0.18, 0.15), (0.01, 0.15), (0.2, 0.17)):
    box('alu', comp, (0.2, w, 0.145), (0.37, y, zc + 0.083), bevel=0.006); box('blue' if y < 0.1 else 'chip', comp, (0.01, w * 0.78, 0.045), (0.469, y, zc + 0.11), bevel=0); box('chip', comp, (0.01, w * 0.78, 0.045), (0.469, y, zc + 0.05), bevel=0)
box('chip', comp, (0.52, 0.05, 0.028), (-0.1, 0.255, zc + 0.023), bevel=0.002)
for k in range(20):
    for q in (0, 1): box('gold', comp, (0.0065, 0.0065, 0.075), (-0.345 + k * 0.0257, 0.243 + q * 0.0245, zc + 0.065), bevel=0)
for x, y, s in ((0.14, -0.15, 0.085), (0.15, 0.08, 0.07), (-0.32, -0.1, 0.09), (-0.32, 0.08, 0.06)): box('chip', comp, (s, s, 0.018), (x, y, zc + 0.018), bevel=0.003)
for k in range(22): box('steel' if k % 3 else 'chip', comp, (0.018, 0.01, 0.008), (-0.38 + (k * 0.137) % 0.58, -0.25 + (k * 0.071) % 0.07, zc + 0.013), bevel=0)
for x in (-0.22, 0.0): box('alu', comp, (0.11, 0.08, 0.035), (x, -0.27, zc + 0.026), bevel=0.008)

# flight controller on a vibration-damped deck
zf = ZT + 0.40
plate(fc, rect(0, 0, 1.0, 0.76, 0.1), [rect(sx * 0.40, 0, 0.07, 0.34, 0.03) for sx in (-1, 1)], zf, 0.025)
for sx in (-1, 1):
    for sy in (-1, 1):
        lathe('rubber', fc, [(0.028, -0.055), (0.05, -0.04), (0.034, -0.01), (0.05, 0.02), (0.028, 0.03)], (sx * 0.44, sy * 0.32, zf - 0.02), n=24)
        cyl('anod', fc, 0.028, 0.2, (sx * 0.44, sy * 0.32, zf - 0.155), n=6); screw(fc, sx * 0.44, sy * 0.32, zf + 0.013, 0.03)
box('black', fc, (0.70, 0.48, 0.10), (0, 0, zf + 0.065), bevel=0.02)
for k in range(8): box('label', fc, (0.055, 0.012, 0.035), (-0.28 + k * 0.08, -0.239, zf + 0.07), bevel=0.003); box('chip', fc, (0.042, 0.006, 0.022), (-0.28 + k * 0.08, -0.246, zf + 0.07), bevel=0)
box('anod', fc, (0.39, 0.39, 0.20), (0, 0.015, zf + 0.215), bevel=0.028)
box('orangeA', fc, (0.396, 0.396, 0.016), (0, 0.015, zf + 0.165), bevel=0.004)
box('black', fc, (0.29, 0.29, 0.008), (0, 0.015, zf + 0.317), bevel=0.003)
bm = bmesh.new(); vs = [bm.verts.new(c) for c in ((0, -0.085, 0), (0.06, 0.06, 0), (0, 0.025, 0), (-0.06, 0.06, 0))]; bm.faces.new(vs)
put(bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.004) and bm, 'orange', fc, (0, 0.015, zf + 0.323))
for sx in (-1, 1):
    for sy in (-1, 1): screw(fc, sx * 0.158, 0.015 + sy * 0.158, zf + 0.312, 0.018)
cyl('ledG', fc, 0.011, 0.006, (0.27, -0.12, zf + 0.117)); cyl('ledR', fc, 0.011, 0.006, (0.30, -0.12, zf + 0.117))
for k, m in enumerate(('red', 'rubber', 'yellow', 'label', 'rubber', 'red')):
    x = -0.27 + k * 0.085
    wire(fc, [(x, -0.24, zf + 0.07), (x * 1.02, -0.33, zf + 0.085), (x * 1.05, -0.40, zf + 0.02), (x * 1.0, -0.36, zf - 0.07), (x * 0.9, -0.2, zf - 0.10)], 0.0105, m)

# GPS on a folding mast at the back
gx, gy = 0.0, 0.62
lathe('anod', gps, [(0, 0), (0.11, 0), (0.11, 0.025), (0.055, 0.04), (0.05, 0.13), (0, 0.13)], (gx, gy, ZT + TH / 2))
tube(gps, (gx, gy, ZT + 0.1), (gx, gy, ZT + 1.02), 0.034)
cyl('orangeA', gps, 0.045, 0.03, (gx, gy, ZT + 0.16), bevel=0.006)
lathe('anod', gps, [(0, 0), (0.05, 0), (0.05, 0.05), (0.16, 0.085), (0.16, 0.1), (0, 0.1)], (gx, gy, ZT + 0.93))
lathe('black', gps, [(0, 0), (0.30, 0), (0.335, 0.015), (0.34, 0.045), (0, 0.045)], (gx, gy, ZT + 1.03), n=96)
lathe('orange', gps, [(0.341, 0.045), (0.345, 0.05), (0.345, 0.062), (0.341, 0.066)], (gx, gy, ZT + 1.03), n=96)
lathe('white', gps, [(0.34, 0.046), (0.338, 0.10)] + [(0.30 + 0.038 * cos(t), 0.10 + 0.045 * sin(t)) for t in [k * pi / 16 for k in range(1, 8)]] + [(0.28, 0.148), (0.15, 0.158), (0, 0.161)], (gx, gy, ZT + 1.03), n=96)
wire(gps, [(gx + 0.02, gy + 0.05, ZT + 1.02), (gx + 0.05, gy + 0.09, ZT + 0.8), (gx + 0.03, gy + 0.045, ZT + 0.5), (gx + 0.06, gy + 0.09, ZT + 0.25), (gx + 0.03, gy + 0.12, ZT + 0.03)], 0.014, 'rubber')

# battery hung under the frame, with strap, label and XT60 plug
zb = -0.27
box('dark', batt, (0.56, 1.36, 0.36), (0, 0.10, zb), bevel=0.05)
box('orange', batt, (0.565, 0.30, 0.365), (0, 0.42, zb), bevel=0.05)
box('label', batt, (0.006, 0.34, 0.15), (0.281, -0.08, zb), bevel=0.002); box('label', batt, (0.006, 0.34, 0.15), (-0.281, -0.08, zb), bevel=0.002)
for sx in (-1, 1):
    text(batt, '6S LiPo', 0.082, (sx * 0.2855, -0.08, zb + 0.028), (pi / 2, 0, sx * pi / 2), 'chip'); text(batt, '22.2 V', 0.05, (sx * 0.2855, -0.08, zb - 0.036), (pi / 2, 0, sx * pi / 2), 'chip')
for y in (-0.36, 0.14): box('rubber', batt, (0.59, 0.12, 0.385), (0, y, zb), bevel=0.05); box('anod', batt, (0.03, 0.15, 0.07), (0.297, y, zb + 0.09), bevel=0.01)
box('yellow', batt, (0.16, 0.17, 0.082), (0.10, -0.80, zb + 0.10), bevel=0.014)
for sx, m in ((-1, 'red'), (1, 'rubber')): wire(batt, [(sx * 0.06, -0.57, zb + 0.02), (0.03 + sx * 0.07, -0.65, zb + 0.0), (0.10 + sx * 0.05, -0.68, zb + 0.07), (0.10 + sx * 0.04, -0.73, zb + 0.10)], 0.03, m)

# stabilised camera under the nose
cy, cz = -1.02, -0.30
plate(cam, rect(0, cy + 0.06, 0.44, 0.36, 0.08), [circle(0, cy + 0.06, 0.07)], -0.055, 0.024)
for sx in (-1, 1): lathe('rubber', cam, [(0.02, 0), (0.042, 0.012), (0.026, 0.028), (0.042, 0.044), (0.02, 0.056)], (sx * 0.17, cy + 0.17, -0.05), n=24)
cyl('anod', cam, 0.105, 0.09, (0, cy + 0.06, -0.115), bevel=0.012); cyl('orangeA', cam, 0.107, 0.012, (0, cy + 0.06, -0.10), bevel=0.003)
box('anod', cam, (0.09, 0.30, 0.05), (0.0, cy + 0.17, -0.175), bevel=0.018); box('anod', cam, (0.09, 0.05, 0.20), (0, cy + 0.30, cz + 0.04), bevel=0.018)
cyl('anod', cam, 0.09, 0.08, (0, cy + 0.245, cz), (pi / 2, 0, 0), 0.012)
box('anod', cam, (0.52, 0.05, 0.09), (0, cy + 0.20, cz), bevel=0.02)
for sx in (-1, 1): box('anod', cam, (0.045, 0.26, 0.09), (sx * 0.255, cy + 0.085, cz), bevel=0.018)
cyl('anod', cam, 0.085, 0.07, (0.235, cy, cz), (0, pi / 2, 0), 0.012); cyl('orangeA', cam, 0.05, 0.075, (0.237, cy, cz), (0, pi / 2, 0), 0.004)
box('black', cam, (0.36, 0.27, 0.30), (0, cy, cz), bevel=0.045)
RX = (pi / 2, 0, 0)
lathe('anod', cam, [(0, 0), (0.135, 0), (0.135, 0.10), (0.128, 0.11), (0.112, 0.11), (0.095, 0.07), (0, 0.07)], (0, cy - 0.12, cz), RX, n=72)
lathe('orangeA', cam, [(0.1355, 0.045), (0.138, 0.048), (0.138, 0.060), (0.1355, 0.063)], (0, cy - 0.12, cz), RX, n=72)
lathe('glass', cam, [(0.098, 0.072), (0.08, 0.086), (0.05, 0.096), (0.02, 0.100), (0, 0.1005)], (0, cy - 0.12, cz), RX, n=64)

# telemetry antennas
for sx in (-1, 1):
    b0 = Vector((sx * 0.55, 0.80, ZT + 0.03)); d = Vector((sx * 0.35, 0.25, 1)).normalized()
    cyl('gold', frame, 0.034, 0.06, b0 + d * 0.02, d.to_track_quat('Z', 'X').to_euler(), n=6)
    cyl('rubber', frame, 0.028, 0.62, b0 + d * 0.36, d.to_track_quat('Z', 'X').to_euler(), 0.012, r2=0.020)

if VIEW == 'anatomy':
    gps.location.z = 1.75; fc.location.z = 1.10; comp.location.z = 0.50; batt.location = (0, 0.15, -0.72); cam.location = (0, -0.75, -0.25)
    for ar, an in zip(arms, ANG): ar.location = (cos(an) * 0.42, sin(an) * 0.42, 0)

# ------------------------------------------------------------------ studio
BG = (0.0125, 0.0150, 0.0175)
w = scene.world or bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (*BG, 1); bg.inputs[1].default_value = 1
def light(loc, size, power, color=(1, 1, 1), target=(0, 0, 0.1), sy=None):
    l = bpy.data.lights.new('area', 'AREA'); l.energy = power; l.color = color; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('area', l); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((-2, -2, 9), 7, 1100, (1, 0.98, 0.95), sy=4)             # large overhead softbox
light((-8, -5, 2.5), 2.2, 620, (0.80, 0.90, 1), sy=7)          # cool side strip
light((7.5, 5.5, 3.5), 2, 520, (1, 0.90, 0.80), sy=7)         # warm rim
light((-5, 8, 4), 2, 1000, (0.85, 0.93, 1), sy=6)              # cool rim
light((3, -9, 1.5), 5, 260, (1, 1, 1), sy=2)                  # low front fill
fl = bmesh.new(); bmesh.ops.create_grid(fl, x_segments=1, y_segments=1, size=400)
add('floor', (0.014, 0.016, 0.019), 0.62, Specular_IOR_Level=0.3)
t = M['floor'].node_tree; N = t.nodes; out = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
tc = N.new('ShaderNodeTexCoord'); ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; mr = N.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
mr.inputs['From Min'].default_value = 2.5; mr.inputs['From Max'].default_value = 11
em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = (*BG, 1); mx = N.new('ShaderNodeMixShader')
t.links.new(tc.outputs['Object'], ln.inputs[0]); t.links.new(ln.outputs['Value'], mr.inputs['Value']); t.links.new(mr.outputs[0], mx.inputs[0])
t.links.new(bs.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs['Surface'])
put(fl, 'floor', None, (0, 0, -1.22 if VIEW != 'anatomy' else -1.9))

cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); COL.objects.link(co); scene.camera = co
pos, tgt, cd.lens, fstop = {
    'hero': ((-5.6, -11.2, 4.6), (0, 0, 0.0), 62, 0.7),
    'close': ((-4.6, -4.6, 2.5), (-1.0, -1.0, 0.36), 62, 2.2),
    'anatomy': ((-6.8, -13.6, 5.2), (0, 0, 0.95), 56, 1.4),
}['hero' if VIEW == 'film' else VIEW]
co.location = pos; co.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
cd.dof.use_dof = True; cd.dof.focus_distance = (Vector(tgt) - Vector(pos)).length - 0.7; cd.dof.aperture_fstop = fstop

# ------------------------------------------------------------------ film: transparent frames for the website
N_FRAMES = 144  # 30 a second
if VIEW == 'film':
    import json, os
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    ease = lambda t: (1 - cos(pi * min(1, max(0, t)))) / 2
    seg = lambda f, x, y: ease((f - x) / (y - x))
    LIFT = 1.15
    PARTS = {'gps': (gps, (0, 0, 1.75), 62, 98), 'fc': (fc, (0, 0, 1.10), 70, 106), 'companion': (comp, (0, 0, 0.50), 78, 114),
             'battery': (batt, (0, 0.15, -0.72), 86, 122), 'camera': (cam, (0, -0.75, -0.25), 94, 130)}
    # propellers: gentle spin-up, hover, then coast down so that they stop in the pose set above
    speed = lambda f: 78 * seg(f, 2, 30) * (1 - seg(f, 44, 84))
    left = [0.0] * (N_FRAMES + 1)
    for f in range(N_FRAMES - 1, -1, -1): left[f] = left[f + 1] + speed(f)
    blades = [o for o in bpy.data.objects if o.name.startswith('prop')]
    rest = {o.name: o.rotation_euler[2] for o in blades}
    ANCH = {'gps': (gps, (0, 0.62, ZT + 1.1)), 'fc': (fc, (-0.2, -0.05, zf + 0.22)), 'companion': (comp, (0.42, -0.1, zc + 0.1)),
            'battery': (batt, (0.28, -0.2, zb)), 'camera': (cam, (-0.1, cy - 0.2, cz)), 'motor': (arms[1], (MR - 0.05, 0, 0.42))}
    track = {k: [] for k in ANCH}
    cd.lens = 66; cd.dof.use_dof = False
    for f in range(N_FRAMES):
        up = seg(f, 20, 58)
        root.location = (0, 0, LIFT * up)
        lean = sin(pi * min(1, max(0, (f - 20) / 38)))
        root.rotation_euler = (radians(2.4) * lean, radians(-1.6) * lean, 0)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('rotation_euler', frame=f)
        for o, to, x, y in PARTS.values():
            k = seg(f, x, y); o.location = [c * k for c in to]; o.keyframe_insert('location', frame=f)
        k = seg(f, 102, 140)
        for ar, an in zip(arms, ANG): ar.location = (cos(an) * 0.42 * k, sin(an) * 0.42 * k, 0); ar.keyframe_insert('location', frame=f)
        for o in blades:
            sign = 1 if o.name in ('prop0', 'prop2') else -1
            o.rotation_euler[2] = rest[o.name] - sign * radians(left[f]); o.keyframe_insert('rotation_euler', frame=f)
        # camera: one slow continuous move around the drone
        g = ease(f / (N_FRAMES - 1)); az = radians(-128 + 14.5 * g); el = radians(15.5 + 2.5 * g); dist = 15.6 + 1.0 * g
        t_ = Vector((0, 0, 0.35 + (LIFT + 0.42) * seg(f, 14, 110)))
        co.location = t_ + dist * Vector((cos(el) * cos(az), cos(el) * sin(az), sin(el))); co.rotation_euler = (t_ - co.location).to_track_quat('-Z', 'Y').to_euler()
        co.keyframe_insert('location', frame=f); co.keyframe_insert('rotation_euler', frame=f)
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, WIDTH * 5 // 6
    os.makedirs(OUT, exist_ok=True)
    for f in range(N_FRAMES):
        scene.frame_set(f)
        for k, (o, p_) in ANCH.items():
            v = world_to_camera_view(scene, co, o.matrix_world @ Vector(p_)); track[k].append([round(v.x * 100, 2), round((1 - v.y) * 100, 2)])
    json.dump(track, open(os.path.join(OUT, 'anchors.json'), 'w'), separators=(',', ':'))
    # bright studio: white surroundings to reflect, the page itself shows through behind
    bg.inputs[0].default_value = (0.80, 0.84, 0.88, 1); bg.inputs[1].default_value = 0.5
    floor = next(o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] == M['floor']); floor.location.z = -1.215; floor.is_shadow_catcher = True
    floor.data.materials[0] = principled('catch', (0.6, 0.6, 0.6), 0.9)[0]
    scene.render.film_transparent = True
    scene.render.use_motion_blur = True; scene.render.motion_blur_shutter = 0.6
    for o in blades + [c_ for b_ in blades for c_ in b_.children]: o.cycles.motion_steps = 4

# ------------------------------------------------------------------ render (CUDA: OptiX needs a newer NVIDIA driver)
r = scene.render; r.engine = 'CYCLES'; c = scene.cycles
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'CUDA'
for d in pr.get_devices_for_type('CUDA'): d.use = d.type == 'CUDA'
c.device = 'GPU'; c.samples = SAMPLES; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05 if VIEW == 'film' else 0.015
c.use_denoising = True; c.denoising_use_gpu = True; c.denoising_prefilter = 'FAST'; c.denoiser = 'OPENIMAGEDENOISE'; c.sample_clamp_indirect = 6; c.max_bounces = 4 if VIEW == 'film' else 8
r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, WIDTH * 5 // 6 if VIEW == 'film' else WIDTH * 5 // 8, 100
scene.view_settings.view_transform = 'AgX'
for look in ('AgX - Medium High Contrast', 'Medium High Contrast'):
    try: scene.view_settings.look = look; break
    except TypeError: pass
if VIEW == 'film':  # keeps the product colours true: AgX turns bright orange pink
    scene.view_settings.view_transform = 'Khronos PBR Neutral'; scene.view_settings.look = 'None'; scene.view_settings.exposure = -0.25
r.filepath = OUT; r.image_settings.file_format = 'PNG'
if SAVE: bpy.ops.wm.save_as_mainfile(filepath=SAVE)
print('BUILT objects', len(bpy.data.objects), 'look', scene.view_settings.look, flush=True)
if VIEW == 'film':
    r.use_persistent_data = True; r.image_settings.color_mode = 'RGBA'; r.filepath = OUT.rstrip('/') + '/f####'
    import time
    for f in range(FRAMES[0], FRAMES[1] + 1, FRAMES[2] if len(FRAMES) > 2 else 1):
        t0 = time.time(); scene.frame_set(f); r.filepath = f"{OUT.rstrip('/')}/f{f:04d}.png"
        bpy.ops.render.render(write_still=True); print('FRAME', f, f'{time.time() - t0:.1f}s', flush=True)
else: bpy.ops.render.render(write_still=True)
print('RENDERED', OUT, flush=True)

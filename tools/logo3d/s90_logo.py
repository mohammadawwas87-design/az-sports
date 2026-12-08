# «90 ثانية» 3D animated logo - Blender 5.x (EEVEE), AZ SPORT ORIGINAL
# Identity (Mohammad, 7 Dec 2026): navy #0B1030, electric violet #6E3BFF, magenta #FF2D7A, ice silver #E8ECF5
# Run in background:  blender -b -P s90_logo.py -- <hero|sting> <16x9|9x16> <check|video|blend>
import bpy, bmesh, math, os, sys, random, time
from mathutils import Vector

OUT = os.path.join(os.path.expanduser("~"), "Videos", "AZ_BLENDER", "90s_logo")
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
VARIANT = ARGS[0] if len(ARGS) > 0 else "hero"
ASPECT = ARGS[1] if len(ARGS) > 1 else "16x9"
MODE = ARGS[2] if len(ARGS) > 2 else "check"
T0 = time.time()
def log(*a): print("[S90 %.1fs]" % (time.time() - T0), *a, flush=True)
log("start", VARIANT, ASPECT, MODE)

# timing (frames @30fps)
T = {
    "hero":  dict(ring=(1, 30), ball=(18, 44), digits=(40, 52, 58), plate=(58, 70, 76), orbit=(48, 80),
                  sweep=(96, 126), press=(112, 118, 126), end=150),
    "sting": dict(ring=(1, 14), ball=(6, 20), digits=(18, 24, 27), plate=(26, 32, 35), orbit=(22, 38),
                  sweep=(42, 60), press=(50, 54, 60), end=75),
    # «kick» (ملاحظة محمد 8 ديسمبر): الكرة تنطلق وتركّب الشعار على إيقاع الشارة (132 BPM، النبضات من mix/90S_01_Main_Signature_Theme.mp3)
    "kick":  dict(ring=(14, 68), ball=(14, 96), digits=(82, 96, 100), plate=(123, 127, 132), orbit=(150, 177),
                  sweep=(205, 232), press=(177, 181, 188), end=240),
}[VARIANT]
BEAT = {"lights": 14, "b2": 28, "ringdone": 68, "nine": 82, "zero": 96, "plate": 123, "orbit": 150, "press": 177, "sweep": 205, "final": 232}

def hexc(h, a=1.0):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (c[0], c[1], c[2], a)
NAVY, VIOLET, MAGENTA, ICE = hexc("#0B1030"), hexc("#6E3BFF"), hexc("#FF2D7A"), hexc("#E8ECF5")
CYAN, BLUE = hexc("#22D3FF"), hexc("#2F6BFF")

# ---------------- clean ----------------
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
scn = bpy.context.scene
random.seed(90)
def link(o): scn.collection.objects.link(o); return o

def mat(name, color, metal=0.0, rough=0.3, emit=None, emit_str=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    for k, v in (("Base Color", color), ("Metallic", metal), ("Roughness", rough), ("Coat Weight", coat), ("Coat Roughness", 0.04)):
        if k in p.inputs:
            try: p.inputs[k].default_value = v
            except Exception: pass
    if emit:
        for k, v in (("Emission Color", emit), ("Emission Strength", emit_str)):
            if k in p.inputs: p.inputs[k].default_value = v
    return m

def emis_mat(name, color, strength, fade=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = color; em.inputs["Strength"].default_value = strength
    em.name = "EM"
    if fade:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
        mx.name = "FADE"; mx.inputs["Fac"].default_value = 1.0
        nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs["Surface"])
        for attr, val in (("surface_render_method", 'BLENDED'), ("blend_method", 'BLEND')):
            try: setattr(m, attr, val)
            except Exception: pass
    else:
        nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m

M_CHROME = mat("S90_Chrome", (0.95, 0.96, 1.0, 1), 1.0, 0.04)
M_SILVER = mat("S90_Silver", ICE, 1.0, 0.12, ICE, 0.25)
M_VIOLET_EDGE = mat("S90_VioletEdge", (0.10, 0.03, 0.45, 1), 0.5, 0.22, VIOLET, 5.0, coat=1.0)
M_PLATE = mat("S90_Plate", (0.10, 0.03, 0.55, 1), 0.3, 0.25, VIOLET, 0.55, coat=0.6)
M_FACE = mat("S90_RingFace", (0.012, 0.014, 0.05, 1), 0.6, 0.18, coat=1.0)
M_FLOOR = mat("S90_Floor", (0.006, 0.008, 0.03, 1), 0.7, 0.12)
M_WHITE = mat("Ball_White", (0.95, 0.95, 0.97, 1), 0.0, 0.25, coat=0.6)
M_BLACK = mat("Ball_Black", (0.015, 0.015, 0.03, 1), 0.0, 0.3, coat=0.6)
M_SEAM = mat("Ball_Seam", (0.01, 0.01, 0.01, 1), 0.0, 0.6)
M_MAG = emis_mat("S90_Magenta", MAGENTA, 14.0)
M_VGLOW = emis_mat("S90_VioletGlow", VIOLET, 10.0)
M_CYAN = emis_mat("S90_Cyan", CYAN, 12.0)
M_SHOCK = emis_mat("S90_Shock", (0.75, 0.6, 1.0, 1), 14.0, fade=True)

def font(names):
    for f in names:
        p = os.path.join("C:\\Windows\\Fonts", f)
        if os.path.exists(p): return bpy.data.fonts.load(p, check_existing=True)
    return None
F_DIG = font(("ariblk.ttf", "impact.ttf", "arialbd.ttf"))
F_AR = font(("tahomabd.ttf", "segoeuib.ttf", "arialbd.ttf"))

ROOT = link(bpy.data.objects.new("S90_LOGO", None))

def text_obj(name, body, size, extrude, bevel, material, fnt, offset=0.0, parent=None, shear=0.0):
    c = bpy.data.curves.new(name, 'FONT'); c.body = body
    if fnt: c.font = fnt
    c.size = size; c.extrude = extrude; c.bevel_depth = bevel; c.bevel_resolution = 4; c.offset = offset; c.shear = shear
    c.align_x = 'CENTER'; c.align_y = 'CENTER'
    o = link(bpy.data.objects.new(name, c)); o.data.materials.append(material)
    o.rotation_euler = (math.radians(90), 0, 0); o.parent = parent or ROOT
    return o

# ---------------- timer ring ----------------
RING_C = (1.35, 0.45, 0.3)
RING = link(bpy.data.objects.new("S90_Ring", None)); RING.parent = ROOT; RING.location = RING_C
R_OUT = 3.2

def torus(name, R, r, m, parent):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=160, minor_segments=20)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m)
    o.rotation_euler = (math.radians(90), 0, 0); o.parent = parent
    for p in o.data.polygons: p.use_smooth = True
    return o
torus("S90_RingOuter", R_OUT, 0.2, M_CHROME, RING)
torus("S90_RingInner", R_OUT - 0.62, 0.05, M_CHROME, RING)

# ring face (annulus) between the two tori
bm = bmesh.new()
outer = bmesh.ops.create_circle(bm, cap_ends=False, radius=R_OUT - 0.02, segments=160)["verts"]
inner = bmesh.ops.create_circle(bm, cap_ends=False, radius=R_OUT - 0.6, segments=160)["verts"]
for i in range(160):
    bm.faces.new((outer[i], outer[(i + 1) % 160], inner[(i + 1) % 160], inner[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
me = bpy.data.meshes.new("S90_RingFace"); bm.to_mesh(me); bm.free()
FACE = link(bpy.data.objects.new("S90_RingFace", me)); FACE.data.materials.append(M_FACE)
FACE.rotation_euler = (math.radians(90), 0, 0); FACE.location = (0, 0.06, 0); FACE.parent = RING
sol = FACE.modifiers.new("Solid", 'SOLIDIFY'); sol.thickness = 0.08

# ticks: 60, every 5th long
TICKS = []
for i in range(60):
    a = math.radians(90 - i * 6); long_ = i % 5 == 0
    L = 0.36 if long_ else 0.18; rr = R_OUT - 0.12 - L / 2
    bpy.ops.mesh.primitive_cube_add(size=1)
    t = bpy.context.active_object; t.name = "S90_Tick%02d" % i
    t.scale = (0.05 if long_ else 0.03, 0.05, L / 2 * 2)
    t.location = (rr * math.cos(a), -0.02, rr * math.sin(a)); t.rotation_euler = (0, -(a - math.radians(90)), 0)
    t.data.materials.append(M_CHROME if long_ else M_SILVER); t.parent = RING; TICKS.append(t)

# magenta countdown arc (bevelled circle curve, bevel_factor animated)
cv = bpy.data.curves.new("S90_Arc", 'CURVE'); cv.dimensions = '3D'; cv.resolution_u = 64
sp = cv.splines.new('POLY'); N = 121; sp.points.add(N - 1)
for i in range(N):
    a = math.radians(90 - i * 3); rr = R_OUT - 0.31
    sp.points[i].co = (rr * math.cos(a), -0.12, rr * math.sin(a), 1)
cv.bevel_depth = 0.045; cv.bevel_resolution = 4
for attr in ("bevel_factor_mapping_start", "bevel_factor_mapping_end"):
    try: setattr(cv, attr, 'SPLINE')
    except Exception: pass
ARC = link(bpy.data.objects.new("S90_Arc", cv)); ARC.data.materials.append(M_MAG); ARC.parent = RING

# crown (stopwatch button) on top
CROWN = link(bpy.data.objects.new("S90_Crown", None)); CROWN.parent = RING; CROWN.location = (0, 0, R_OUT + 0.05)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.16, depth=0.5)
st = bpy.context.active_object; st.name = "S90_CrownStem"; st.location = (0, 0, 0.25); st.data.materials.append(M_CHROME); st.parent = CROWN
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.36, depth=0.34)
cap = bpy.context.active_object; cap.name = "S90_CrownCap"; cap.location = (0, 0, 0.62); cap.data.materials.append(M_CHROME); cap.parent = CROWN
bv = cap.modifiers.new("Bevel", 'BEVEL'); bv.width = 0.03; bv.segments = 2
for p in st.data.polygons: p.use_smooth = True
CROWN_POS = Vector(CROWN.location)

# ---------------- digits ----------------
DIG = link(bpy.data.objects.new("S90_Digits", None)); DIG.parent = ROOT
DIG_POS = Vector((-0.55, -0.75, 0.7)); DIG.location = DIG_POS
SZ = 4.5; ADV = SZ * 0.64
NINE = text_obj("S90_9", "9", SZ, 0.5, 0.06, M_CHROME, F_DIG, parent=DIG, shear=0.12); NINE.location = (-ADV / 2, 0, 0)
ZERO = text_obj("S90_0", "0", SZ, 0.5, 0.06, M_CHROME, F_DIG, parent=DIG, shear=0.12); ZERO.location = (ADV / 2, 0, 0)
for src in (NINE, ZERO):
    e = text_obj(src.name + "_Edge", src.data.body, SZ, 0.3, 0.03, M_VIOLET_EDGE, F_DIG, offset=0.15, parent=src, shear=0.12)
    e.rotation_euler = (0, 0, 0); e.location = (0, 0, -0.42)

# ---------------- football inside the zero ----------------
def football(name, radius):
    phi = (1 + 5 ** 0.5) / 2
    base = [(0, 1, 3 * phi), (1, 2 + phi, 2 * phi), (phi, 2, 2 * phi + 1)]
    pts = set()
    for a, b, c in base:
        for sa in ((1, -1) if a else (1,)):
            for sb in ((1, -1) if b else (1,)):
                for sc in ((1, -1) if c else (1,)):
                    v = (a * sa, b * sb, c * sc)
                    for p in (v, (v[1], v[2], v[0]), (v[2], v[0], v[1])):
                        pts.add(tuple(round(x, 6) for x in p))
    bm = bmesh.new()
    for p in pts: bm.verts.new(p)
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    junk = [g for k in ("geom_interior", "geom_unused") for g in res.get(k, []) if g.is_valid]
    if junk: bmesh.ops.delete(bm, geom=junk, context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=0.02, verts=bm.verts[:], edges=bm.edges[:])
    panels = bm.faces[:]
    kind = {f: (1 if len(f.verts) == 5 else 0) for f in panels}
    bmesh.ops.inset_individual(bm, faces=panels, thickness=0.05, depth=0.035)
    r2 = bmesh.ops.inset_individual(bm, faces=panels, thickness=0.06, depth=0.0)["faces"]
    r3 = bmesh.ops.inset_individual(bm, faces=panels, thickness=0.04, depth=0.0)["faces"]
    for f in bm.faces: f.material_index = 2
    for f in panels: f.material_index = kind[f]
    def take(ring, src):
        s_ = set(src)
        for f in ring:
            for e in f.edges:
                for g in e.link_faces:
                    if g in s_: f.material_index = g.material_index
    take(r3, panels); take(r2, r3)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for poly in me.polygons: poly.use_smooth = True
    o = link(bpy.data.objects.new(name, me))
    for m in (M_WHITE, M_BLACK, M_SEAM): o.data.materials.append(m)
    sub = o.modifiers.new("Sub", 'SUBSURF'); sub.subdivision_type = 'SIMPLE'; sub.levels = 2; sub.render_levels = 3
    cast = o.modifiers.new("Cast", 'CAST'); cast.factor = 1.0
    s = radius / 4.96; o.scale = (s, s, s); o.parent = ROOT
    return o

BALL_R = 0.66
BALL = football("S90_Ball", BALL_R)
BALL_END = DIG_POS + Vector((ADV / 2 + 0.05, -0.45, -0.2))

# ---------------- plate «ثانية» ----------------
def slab(name, w, h, d, m, skew=0.32, parent=None, bevel=0.05):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w; v.co.y *= d; v.co.z *= h; v.co.x += v.co.z * skew
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.data.materials.append(m)
    b = o.modifiers.new("Bevel", 'BEVEL'); b.width = bevel; b.segments = 3
    o.parent = parent or ROOT
    return o
PLATE = slab("S90_Plate", 5.0, 1.6, 0.3, M_PLATE, skew=0.38); PLATE_POS = Vector((0.75, -1.45, -1.45)); PLATE.location = PLATE_POS
PB = slab("S90_PlateBorder", 5.22, 1.82, 0.18, M_CHROME, parent=PLATE, skew=0.38); PB.location = (0, 0.09, 0)
PG = slab("S90_PlateGlow", 5.36, 1.94, 0.04, M_VGLOW, parent=PLATE, bevel=0.02, skew=0.38); PG.location = (0, 0.2, 0)
AR_WORD = "\uFE94\uFEF4\uFEE7\uFE8E\uFE9B"   # «ثانية» pre-shaped (Blender has no Arabic shaping)
WORD = text_obj("S90_Thania", AR_WORD, 1.65, 0.10, 0.018, M_SILVER, F_AR, parent=PLATE)
WORD.rotation_euler = (math.radians(90), 0, 0); WORD.location = (0.0, -0.2, 0.05)
WORD.data.space_character = 1.0

# ---------------- orbit swoosh ----------------
def ellipse_curve(name, a, b, tilt, bevel, m, start=0.0, span=1.0, y=0.0):
    cv = bpy.data.curves.new(name, 'CURVE'); cv.dimensions = '3D'
    sp = cv.splines.new('POLY'); n = 180; sp.points.add(n - 1)
    for i in range(n):
        t = 2 * math.pi * (start + span * i / (n - 1))
        x, z = a * math.cos(t), b * math.sin(t)
        sp.points[i].co = (x, y + z * math.sin(tilt), z * math.cos(tilt), 1)
    cv.bevel_depth = bevel; cv.bevel_resolution = 4
    for attr in ("bevel_factor_mapping_start", "bevel_factor_mapping_end"):
        try: setattr(cv, attr, 'SPLINE')
        except Exception: pass
    o = link(bpy.data.objects.new(name, cv)); o.data.materials.append(m); o.parent = ROOT
    return o
ORB = ellipse_curve("S90_Orbit", 5.1, 1.35, math.radians(-12), 0.055, M_VGLOW, start=0.55, span=0.9)
ORB.location = (0.6, 0.25, 0.05); ORB.rotation_euler = (0, math.radians(8), 0)
ORB_C = ellipse_curve("S90_OrbitCyan", 5.12, 1.37, math.radians(-12), 0.035, M_MAG, start=0.40, span=0.25)
ORB_C.location = ORB.location; ORB_C.rotation_euler = ORB.rotation_euler

# shockwave ring
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=False, radius=1.0, segments=96)
ret = bmesh.ops.extrude_edge_only(bm, edges=bm.edges[:])
for v in [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]: v.co *= 1.1
me = bpy.data.meshes.new("S90_Shock"); bm.to_mesh(me); bm.free()
SHOCK = link(bpy.data.objects.new("S90_Shock", me)); SHOCK.data.materials.append(M_SHOCK)
SHOCK.rotation_euler = (math.radians(90), 0, 0); SHOCK.location = BALL_END + Vector((0, -0.6, 0))

# ---------------- stage: floor, podium disc, backdrop ----------------
me = bpy.data.meshes.new("S90_Floor"); me.from_pydata([(-40, -25, 0), (40, -25, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)])
FLOOR = link(bpy.data.objects.new("S90_Floor", me)); FLOOR.location = (0, 0, -3.3); FLOOR.data.materials.append(M_FLOOR)
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=4.6, depth=0.18, location=(0.35, 0.6, -3.21))
POD = bpy.context.active_object; POD.name = "S90_Podium"; POD.data.materials.append(M_FACE)
POD.scale = (1.0, 0.42, 1.0)
bpy.ops.mesh.primitive_torus_add(major_radius=4.62, minor_radius=0.035, major_segments=160, minor_segments=8, location=(0.35, 0.6, -3.11))
PODR = bpy.context.active_object; PODR.name = "S90_PodiumRing"; PODR.data.materials.append(M_VGLOW); PODR.scale = (1.0, 0.42, 1.0)

me = bpy.data.meshes.new("S90_Backdrop"); me.from_pydata([(-35, 0, -10), (35, 0, -10), (35, 0, 30), (-35, 0, 30)], [], [(0, 1, 2, 3)])
BG = link(bpy.data.objects.new("S90_Backdrop", me)); BG.location = (0, 9, 0)
mb = bpy.data.materials.new("S90_BackGlow"); mb.use_nodes = True
nt = mb.node_tree; nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (0.075, 0.075, 0.12); mp.inputs["Location"].default_value = (0, 0, -0.02)
gr = nt.nodes.new("ShaderNodeTexGradient"); gr.gradient_type = 'SPHERICAL'
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.001, 0.0012, 0.006, 1)
e1 = ramp.color_ramp.elements.new(0.7); e1.color = (0.012, 0.016, 0.07, 1)
ramp.color_ramp.elements[-1].position = 0.97; ramp.color_ramp.elements[-1].color = (0.16, 0.05, 0.75, 1)
nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], gr.inputs["Vector"])
nt.links.new(gr.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
em.inputs["Strength"].default_value = 0.9; nt.links.new(em.outputs[0], out.inputs["Surface"])
BG.data.materials.append(mb)

# world: dark for camera, cool gradient for chrome reflections
w = scn.world or bpy.data.worlds.new("World"); scn.world = w; w.use_nodes = True
wn = w.node_tree; wn.nodes.clear()
wo = wn.nodes.new("ShaderNodeOutputWorld"); mix = wn.nodes.new("ShaderNodeMixShader"); lp = wn.nodes.new("ShaderNodeLightPath")
bg_dark = wn.nodes.new("ShaderNodeBackground"); bg_dark.inputs["Color"].default_value = (0.001, 0.0012, 0.005, 1)
bg_ref = wn.nodes.new("ShaderNodeBackground"); bg_ref.inputs["Strength"].default_value = 1.5
wtc = wn.nodes.new("ShaderNodeTexCoord"); sep = wn.nodes.new("ShaderNodeSeparateXYZ")
mr = wn.nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = -1.0; mr.inputs["From Max"].default_value = 1.0
wr = wn.nodes.new("ShaderNodeValToRGB"); el = wr.color_ramp.elements
el[0].position = 0.0; el[0].color = (0.004, 0.005, 0.02, 1); el[1].position = 1.0; el[1].color = (0.85, 0.88, 1.0, 1)
for pos, col in ((0.44, (0.01, 0.01, 0.04, 1)), (0.50, (1.0, 1.0, 1.0, 1)), (0.555, (0.01, 0.01, 0.05, 1)),
                 (0.70, (0.16, 0.06, 0.7, 1)), (0.84, (1.0, 0.25, 0.6, 1))):
    e = el.new(pos); e.color = col
wn.links.new(wtc.outputs["Generated"], sep.inputs[0]); wn.links.new(sep.outputs["Z"], mr.inputs["Value"])
wn.links.new(mr.outputs["Result"], wr.inputs["Fac"]); wn.links.new(wr.outputs["Color"], bg_ref.inputs["Color"])
wn.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
wn.links.new(bg_ref.outputs[0], mix.inputs[1]); wn.links.new(bg_dark.outputs[0], mix.inputs[2])
wn.links.new(mix.outputs[0], wo.inputs["Surface"])

# ---------------- lights ----------------
def aim(o, target):
    d = Vector(target) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
def area(name, loc, power, color, size, sy=None):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = power; ld.color = color[:3]
    ld.shape = 'RECTANGLE'; ld.size = size; ld.size_y = sy or size
    o = link(bpy.data.objects.new(name, ld)); o.location = loc; aim(o, (0, 0, 0)); return o
def spot(name, loc, target, power, color, deg=30):
    ld = bpy.data.lights.new(name, 'SPOT'); ld.energy = power; ld.color = color[:3]
    ld.spot_size = math.radians(deg); ld.spot_blend = 0.4
    o = link(bpy.data.objects.new(name, ld)); o.location = loc; aim(o, target); return o
area("Key", (-4, -8, 6), 1500, (1, 0.98, 1.0, 1), 5)
area("RimViolet", (7, 4, 3), 3000, (0.45, 0.25, 1.0, 1), 4)
area("RimMagenta", (-7, 4, 1.5), 2200, (1.0, 0.2, 0.55, 1), 3)
area("Fill", (2, -9, -1), 300, (0.85, 0.9, 1.0, 1), 6)
SWEEP = area("Sweep", (-9, -4, 0.5), 0, (1, 1, 1, 1), 0.12, 9)
SWEEP.rotation_euler = (math.radians(90), 0, math.radians(-12))
spot("TopL", (-6.5, 3, 9), (-1, 0, -2), 900, (0.6, 0.45, 1.0, 1), 38)
spot("TopR", (6.5, 3, 9), (1, 0, -2), 900, (0.6, 0.45, 1.0, 1), 38)

# fake light beams (no volumetrics on this GPU)
def beam_mat(name, color):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = color; em.inputs["Strength"].default_value = 2.0
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    pw = nt.nodes.new("ShaderNodeMath"); pw.operation = 'POWER'; pw.inputs[1].default_value = 3.0
    tc = nt.nodes.new("ShaderNodeTexCoord"); sp_ = nt.nodes.new("ShaderNodeSeparateXYZ")
    rp = nt.nodes.new("ShaderNodeValToRGB"); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0, 0, 0, 1); e[1].position = 1.0; e[1].color = (0, 0, 0, 1)
    m1 = e.new(0.35); m1.color = (0.28, 0.28, 0.28, 1); m2 = e.new(0.85); m2.color = (0.5, 0.5, 0.5, 1)
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = 'MULTIPLY'
    nt.links.new(lw.outputs["Facing"], inv.inputs[1]); nt.links.new(inv.outputs[0], pw.inputs[0])
    nt.links.new(tc.outputs["Generated"], sp_.inputs[0]); nt.links.new(sp_.outputs["Z"], rp.inputs["Fac"])
    nt.links.new(pw.outputs[0], mul.inputs[0]); nt.links.new(rp.outputs["Color"], mul.inputs[1])
    nt.links.new(mul.outputs[0], mx.inputs["Fac"])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs["Surface"])
    for attr, val in (("surface_render_method", 'BLENDED'), ("blend_method", 'BLEND'), ("use_backface_culling", True)):
        try: setattr(m, attr, val)
        except Exception: pass
    return m
MB_V = beam_mat("S90_BeamV", (0.55, 0.42, 1.0, 1)); MB_M = beam_mat("S90_BeamM", (1.0, 0.35, 0.65, 1))
def beam(name, top, bottom, rb, m):
    top, bottom = Vector(top), Vector(bottom); d = top - bottom
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=rb, radius2=0.08, depth=d.length, location=(bottom + top) / 2)
    o = bpy.context.active_object; o.name = name; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    if hasattr(o, "visible_shadow"): o.visible_shadow = False
    return o
for i, (top, bot, rb, m) in enumerate((((-8.0, 7.0, 11), (-3.0, 2.5, -3.25), 1.8, MB_V), ((-3.8, 7.5, 11.5), (-0.8, 3.5, -3.25), 1.3, MB_M),
                                        ((3.8, 7.5, 11.5), (0.8, 3.5, -3.25), 1.3, MB_M), ((8.0, 7.0, 11), (3.0, 2.5, -3.25), 1.8, MB_V))):
    beam("S90_Beam%d" % i, top, bot, rb, m)

# ---------------- camera ----------------
cd = bpy.data.cameras.new("Cam"); cd.lens = 40
CAM = link(bpy.data.objects.new("Cam", cd)); scn.camera = CAM
CAM.rotation_euler = (math.radians(88), 0, 0)
DIST = 16.5 if ASPECT == "16x9" else 28.0
CAM_END = Vector((0.25, -DIST, 1.15)); CAM_START = Vector((1.3, -DIST - 2.8, 1.8))

# ---------------- animation ----------------
def K(o, path, f, val):
    setattr(o, path, val); o.keyframe_insert(data_path=path, frame=f)
def KD(data, path, f, val):
    setattr(data, path, val); data.keyframe_insert(path, frame=f)
def KN(sock, f, val):
    sock.default_value = val; sock.keyframe_insert("default_value", frame=f)


if VARIANT == "kick":
    B = BEAT; END = T["end"]; RC = Vector(RING_C); RR = R_OUT + 0.75
    def ring_pt(deg, y=-1.0):
        a = math.radians(deg); return RC + Vector((RR * math.cos(a), y, RR * math.sin(a)))
    SBALL = (BALL_R / 4.96,) * 3
    # الأضواء: ظلام ثم تنفتح دفعة واحدة على أول نبضة
    for ob in scn.objects:
        if ob.type == 'LIGHT' and ob.name != "Sweep":
            e0 = ob.data.energy
            ob.data.energy = e0 * 0.04; ob.data.keyframe_insert("energy", frame=1); ob.data.keyframe_insert("energy", frame=B["lights"] - 1)
            ob.data.energy = e0 * 1.35; ob.data.keyframe_insert("energy", frame=B["lights"] + 1)
            ob.data.energy = e0; ob.data.keyframe_insert("energy", frame=B["lights"] + 8)
    for ob in scn.objects:
        if ob.name.startswith("S90_Beam") or ob.name.startswith("S90_Podium"):
            K(ob, "scale", 1, (ob.scale[0], ob.scale[1], 0.001)); K(ob, "scale", B["lights"] - 1, (ob.scale[0], ob.scale[1], 0.001))
            K(ob, "scale", B["lights"] + 3, (ob.scale[0], ob.scale[1], 1.0))
    # الكرة: تُركل من أسفل اليسار، تدور حول الإطار مع رسم القوس، ثم تضرب «9» وترتد إلى قلب «0»
    K(BALL, "scale", 1, SBALL)
    K(BALL, "location", 1, RC + Vector((-11, -9, -6))); K(BALL, "location", B["lights"], RC + Vector((-11, -9, -6)))
    K(BALL, "location", B["b2"], ring_pt(90))
    steps = 12
    for i in range(1, steps + 1):
        f = B["b2"] + round((B["ringdone"] - B["b2"]) * i / steps)
        K(BALL, "location", f, ring_pt(90 - 360 * i / steps))
    NINE_W = DIG_POS + Vector((-ADV / 2, -0.9, 0.2))
    K(BALL, "location", B["nine"], NINE_W + Vector((0.55, -0.2, 0.9)))
    K(BALL, "location", (B["nine"] + B["zero"]) // 2, BALL_END + Vector((-0.4, -1.4, 2.2)))
    K(BALL, "location", B["zero"], BALL_END)
    K(BALL, "location", B["zero"] + 3, BALL_END + Vector((0.05, 0.14, -0.1))); K(BALL, "location", B["zero"] + 8, BALL_END)
    K(BALL, "rotation_euler", B["lights"], (0, 0, 0)); K(BALL, "rotation_euler", B["zero"], (math.radians(-1440), math.radians(420), 0))
    K(BALL, "rotation_euler", END, (math.radians(-1500), math.radians(460), 0))
    # الإطار: يظهر خلف الكرة وهي تدور، وينغلق بضربة على النبضة
    K(RING, "scale", 1, (0.001,) * 3); K(RING, "scale", B["b2"] - 2, (0.001,) * 3)
    K(RING, "scale", B["b2"] + 6, (0.96,) * 3); K(RING, "scale", B["ringdone"], (0.98,) * 3)
    K(RING, "scale", B["ringdone"] + 3, (1.1,) * 3); K(RING, "scale", B["ringdone"] + 8, (1, 1, 1))
    K(RING, "rotation_euler", B["b2"], (0, math.radians(-90), 0)); K(RING, "rotation_euler", B["ringdone"], (0, 0, 0))
    KD(ARC.data, "bevel_factor_end", 1, 0.0); KD(ARC.data, "bevel_factor_end", B["b2"], 0.0); KD(ARC.data, "bevel_factor_end", B["ringdone"], 1.0)
    KD(ARC.data, "bevel_factor_start", B["orbit"], 0.0); KD(ARC.data, "bevel_factor_start", END, 0.25)
    # «9» تنقذف بضربة الكرة، و«0» تنطبق حول الكرة
    K(DIG, "location", 1, DIG_POS)
    for o, f0, push in ((NINE, B["nine"], Vector((-1.2, 0, 0.5))), (ZERO, B["zero"], Vector((0.9, 0, -0.4)))):
        base = Vector(o.location)
        K(o, "scale", 1, (0.001,) * 3); K(o, "scale", f0 - 1, (0.001,) * 3)
        K(o, "scale", f0 + 2, (1.25,) * 3); K(o, "scale", f0 + 6, (0.94,) * 3); K(o, "scale", f0 + 10, (1, 1, 1))
        K(o, "location", f0, base + push); K(o, "location", f0 + 5, base - push * 0.08); K(o, "location", f0 + 10, base)
    # الموجة الصادمة عند انطباق «0»
    K(SHOCK, "scale", 1, (0.001,) * 3); K(SHOCK, "scale", B["zero"], (0.25,) * 3); K(SHOCK, "scale", B["zero"] + 16, (6.5,) * 3)
    fade = M_SHOCK.node_tree.nodes["FADE"].inputs["Fac"]
    KN(fade, 1, 0.0); KN(fade, B["zero"], 0.0); KN(fade, B["zero"] + 1, 1.0); KN(fade, B["zero"] + 16, 0.0)
    # اللوحة «ثانية» تقفز من الأسفل على ضربة البار
    p0, p1, p2 = T["plate"]
    K(PLATE, "location", 1, PLATE_POS + Vector((0, 0, -4.5))); K(PLATE, "location", p0 - 3, PLATE_POS + Vector((0, 0, -4.5)))
    K(PLATE, "location", p1, PLATE_POS + Vector((0, 0, 0.25))); K(PLATE, "location", p2, PLATE_POS)
    K(PLATE, "scale", p0 - 3, (0.6, 1, 0.6)); K(PLATE, "scale", p1, (1.06, 1, 1.06)); K(PLATE, "scale", p2, (1, 1, 1))
    K(WORD, "scale", 1, (0.001,) * 3); K(WORD, "scale", p1, (0.001,) * 3); K(WORD, "scale", p2 + 2, (1.12,) * 3); K(WORD, "scale", p2 + 6, (1, 1, 1))
    o0, o1 = T["orbit"]
    for c in (ORB.data, ORB_C.data):
        KD(c, "bevel_factor_end", 1, 0.0); KD(c, "bevel_factor_end", o0, 0.0); KD(c, "bevel_factor_end", o1, 1.0)
    w0, w1 = T["sweep"]
    K(SWEEP, "location", w0, (-9, -4, 0.5)); K(SWEEP, "location", w1, (9, -4, 0.5))
    for fr, v in ((1, 0), (w0, 0), (w0 + 3, 1200), (w1 - 3, 1200), (w1, 0)):
        SWEEP.data.energy = v; SWEEP.data.keyframe_insert("energy", frame=fr)
    q0, q1, q2 = T["press"]
    K(CROWN, "location", q0, CROWN_POS); K(CROWN, "location", q1, CROWN_POS + Vector((0, 0, -0.25))); K(CROWN, "location", q2, CROWN_POS)
    em_arc = M_MAG.node_tree.nodes["EM"].inputs["Strength"]
    KN(em_arc, 1, 14.0); KN(em_arc, q0, 14.0); KN(em_arc, q1, 45.0); KN(em_arc, q2, 14.0)
    KN(em_arc, B["final"] - 1, 14.0); KN(em_arc, B["final"] + 1, 50.0); KN(em_arc, B["final"] + 7, 16.0)
    # الكاميرا: قريبة ثم ترتد للخلف مع كل ضربة، واهتزاز خفيف عند الضربات
    CS = CAM_END + Vector((1.0, 7.5, 0.6))
    keys = [(1, CS), (B["lights"], CS + Vector((0, -0.6, 0))), (B["ringdone"], CAM_END + Vector((0.7, 3.2, 0.4))),
            (B["zero"], CAM_END + Vector((0.4, 1.6, 0.25))), (B["plate"], CAM_END + Vector((0.2, 0.6, 0.1))),
            (B["final"], CAM_END), (END, CAM_END + Vector((0, -0.15, 0)))]
    for f, v in keys: K(CAM, "location", f, tuple(v))
    for hit in (B["ringdone"], B["zero"], B["plate"]):
        scn.frame_set(hit); base = Vector(CAM.location)
        for k in range(1, 7):
            a = (1 - k / 7) * 0.12
            K(CAM, "location", hit + k, tuple(base + Vector((random.uniform(-a, a), 0, random.uniform(-a, a)))))
        scn.frame_set(hit + 9); K(CAM, "location", hit + 9, tuple(CAM.location))
else:
    r0, r1 = T["ring"]
    K(RING, "scale", 1, (0.001,) * 3); K(RING, "scale", r0, (0.001,) * 3)
    K(RING, "scale", r1 - 4, (1.08,) * 3); K(RING, "scale", r1, (1, 1, 1))
    K(RING, "rotation_euler", r0, (0, math.radians(-200), 0)); K(RING, "rotation_euler", r1, (0, 0, 0))
    # countdown arc: draws full during intro, then drains slowly (time running)
    KD(ARC.data, "bevel_factor_end", 1, 0.0); KD(ARC.data, "bevel_factor_end", r1, 0.0)
    KD(ARC.data, "bevel_factor_end", T["digits"][1], 1.0)
    KD(ARC.data, "bevel_factor_start", T["digits"][1], 0.0); KD(ARC.data, "bevel_factor_start", T["end"], 0.22)

    b0, b1 = T["ball"]
    BALL_START = BALL_END + Vector((8.5, -5.5, 5.0)); BALL_MID = BALL_END + Vector((3.2, -3.2, 3.4))
    K(BALL, "location", 1, BALL_START); K(BALL, "location", b0, BALL_START)
    K(BALL, "location", (b0 + b1) // 2, BALL_MID); K(BALL, "location", b1, BALL_END)
    K(BALL, "location", b1 + 3, BALL_END + Vector((0.06, 0.12, -0.08))); K(BALL, "location", b1 + 8, BALL_END)
    K(BALL, "rotation_euler", b0, (0, 0, 0)); K(BALL, "rotation_euler", b1, (math.radians(-900), math.radians(300), 0))
    K(BALL, "rotation_euler", T["end"], (math.radians(-960), math.radians(340), 0))
    K(BALL, "scale", 1, (0.001,) * 3); K(BALL, "scale", b0, (0.001,) * 3); K(BALL, "scale", b0 + 2, (BALL_R / 4.96,) * 3)

    s0 = b1; s1 = b1 + 16
    K(SHOCK, "scale", 1, (0.001,) * 3); K(SHOCK, "scale", s0, (0.25,) * 3); K(SHOCK, "scale", s1, (6.5,) * 3)
    fade = M_SHOCK.node_tree.nodes["FADE"].inputs["Fac"]
    KN(fade, 1, 0.0); KN(fade, s0, 0.0); KN(fade, s0 + 1, 1.0); KN(fade, s1, 0.0)

    d0, d1, d2 = T["digits"]
    for i, o in enumerate((NINE, ZERO)):
        st_ = d0 - 3 + i * 3
        K(o, "scale", 1, (0.001,) * 3); K(o, "scale", st_, (0.001,) * 3)
        K(o, "scale", d1 - 2 + i * 2, (1.18,) * 3); K(o, "scale", d2 + i * 2, (1, 1, 1))
    K(DIG, "location", d0 - 3, DIG_POS + Vector((0, -2.2, 0))); K(DIG, "location", d1, DIG_POS)

    p0, p1, p2 = T["plate"]
    K(PLATE, "location", 1, PLATE_POS + Vector((0, 0, -3.5))); K(PLATE, "location", p0, PLATE_POS + Vector((0, 0, -3.5)))
    K(PLATE, "location", p1, PLATE_POS + Vector((0, 0, 0.12))); K(PLATE, "location", p2, PLATE_POS)
    K(PLATE, "scale", p0, (0.55, 1, 0.55)); K(PLATE, "scale", p1, (1.04, 1, 1.04)); K(PLATE, "scale", p2, (1, 1, 1))
    K(WORD, "scale", 1, (0.001,) * 3); K(WORD, "scale", p1 - 2, (0.001,) * 3); K(WORD, "scale", p2 + 3, (1, 1, 1))

    o0, o1 = T["orbit"]
    for c in (ORB.data, ORB_C.data):
        KD(c, "bevel_factor_end", 1, 0.0); KD(c, "bevel_factor_end", o0, 0.0); KD(c, "bevel_factor_end", o1, 1.0)

    w0, w1 = T["sweep"]
    K(SWEEP, "location", w0, (-9, -4, 0.5)); K(SWEEP, "location", w1, (9, -4, 0.5))
    sd = SWEEP.data
    for fr, v in ((1, 0), (w0, 0), (w0 + 4, 1000), (w1 - 4, 1000), (w1, 0)):
        sd.energy = v; sd.keyframe_insert("energy", frame=fr)

    # stopwatch button press at the end ("time's up" click)
    q0, q1, q2 = T["press"]
    K(CROWN, "location", q0, CROWN_POS); K(CROWN, "location", q1, CROWN_POS + Vector((0, 0, -0.22))); K(CROWN, "location", q2, CROWN_POS)
    em_arc = M_MAG.node_tree.nodes["EM"].inputs["Strength"]
    KN(em_arc, q0, 14.0); KN(em_arc, q1, 40.0); KN(em_arc, q2, 14.0)

    for fr in range(1, T["end"] + 1, 5):
        t = (fr - 1) / (T["end"] - 1)
        K(CAM, "location", fr, tuple(CAM_START.lerp(CAM_END, 1 - (1 - t) ** 2.2)))
    K(CAM, "location", T["end"], tuple(CAM_END))
    # a little shake on the ball impact
    for k, fr in enumerate(range(b1, b1 + 10)):
        a = (1 - k / 10) * 0.1; t = (fr - 1) / (T["end"] - 1)
        base = CAM_START.lerp(CAM_END, 1 - (1 - t) ** 2.2)
        K(CAM, "location", fr, tuple(base + Vector((random.uniform(-a, a), 0, random.uniform(-a, a)))))

# ---------------- render settings ----------------
r = scn.render
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try: r.engine = eng; break
    except Exception: pass
ee = scn.eevee
for k, v in (("taa_render_samples", 12), ("use_raytracing", True), ("use_motion_blur", True), ("motion_blur_shutter", 0.6),
             ("use_shadows", True), ("fast_gi_resolution", '1')):
    try: setattr(ee, k, v)
    except Exception: pass
try:
    rto = ee.ray_tracing_options
    for k, v in (("resolution_scale", '1'), ("use_denoise", True), ("denoise_spatial", True), ("denoise_temporal", True), ("denoise_bilateral", True)):
        try: setattr(rto, k, v)
        except Exception as e: print("rt", k, e)
except Exception as e: print("rt opts", e)
for k, v in (("use_motion_blur", True), ("motion_blur_shutter", 0.6)):
    try: setattr(r, k, v)
    except Exception: pass
try: scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Punchy'
except Exception: pass
r.resolution_x, r.resolution_y = (1920, 1080) if ASPECT == "16x9" else (1080, 1920)
r.resolution_percentage = 100; r.fps = 30
scn.frame_start = 1; scn.frame_end = T["end"]

def setup_glare():
    try:
        ng = bpy.data.node_groups.new("S90_Comp", "CompositorNodeTree")
        ng.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
        scn.compositing_node_group = ng
        rl = ng.nodes.new("CompositorNodeRLayers"); go = ng.nodes.new("NodeGroupOutput"); gl = ng.nodes.new("CompositorNodeGlare")
        for k, v in (("Type", "Bloom"), ("Quality", "High"), ("Threshold", 0.85), ("Strength", 0.55), ("Size", 0.6)):
            if k in gl.inputs:
                try: gl.inputs[k].default_value = v
                except Exception: pass
        ng.links.new(rl.outputs["Image"], gl.inputs["Image"]); ng.links.new(gl.outputs[0], go.inputs[0])
    except Exception as e:
        print("glare skip:", e)
setup_glare()
log("scene built")

name = "90s_logo_%s_%s" % (VARIANT, ASPECT)
if MODE == "video":
    try: r.image_settings.media_type = 'VIDEO'
    except Exception: pass
    r.image_settings.file_format = 'FFMPEG'
    r.ffmpeg.format = 'MPEG4'; r.ffmpeg.codec = 'H264'; r.ffmpeg.constant_rate_factor = 'HIGH'
    tmp = os.path.join(OUT, "_rendering_" + name + "_"); r.filepath = tmp
    bpy.ops.render.render(animation=True)
    for f in os.listdir(OUT):
        if f.startswith("_rendering_" + name):
            dst = os.path.join(OUT, name + ".mp4")
            if os.path.exists(dst): os.remove(dst)
            os.replace(os.path.join(OUT, f), dst)
    log("video done", name)
elif MODE == "blend":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, name + ".blend"))
    log("saved blend")
else:
    r.image_settings.file_format = 'PNG'; r.resolution_percentage = 50
    frames = [int(a) for a in ARGS[3:]] or [T["ball"][1] - 4, T["plate"][1] + 2, T["end"]]
    for fr in frames:
        scn.frame_set(fr)
        r.filepath = os.path.join(OUT, "check_%s_f%03d.png" % (name, fr))
        bpy.ops.render.render(write_still=True)
        log("rendered", r.filepath)
    log("checks done")

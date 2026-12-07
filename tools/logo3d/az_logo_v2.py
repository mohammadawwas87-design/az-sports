# AZ SPORT 3D logo v2 - Blender 4.2+/5.x
# Interactive (Scripting tab): builds hero 16x9 and renders 2 check stills.
# Background: blender -b -P az_logo_v2.py -- <hero|sting> <16x9|9x16>
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

OUT = os.path.join(os.path.expanduser("~"), "Videos", "AZ_LOGO")
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
BACKGROUND = bool(ARGS)
VARIANT = ARGS[0] if ARGS else "hero"
ASPECT = ARGS[1] if len(ARGS) > 1 else "16x9"
MODE = ARGS[2] if len(ARGS) > 2 else "video"        # video | check
FLAGS = set(ARGS[3:])                               # novol nort noparticles
SAMPLES = 16
import time
T0 = time.time()
def log(*a):
    print("[AZ %.1fs]" % (time.time() - T0), *a, flush=True)
log("start", VARIANT, ASPECT, MODE, FLAGS)

T = {
    "hero":  dict(path=(1, 42), mid=(14, 0.45), az=(38, 46, 50, 54), impact=44, shock=(44, 62), shake=(44, 58),
                  sw=((50, 78), (54, 82)), ban=(60, 76, 80), sweep=(92, 128), url=(118, 138), end=180),
    "sting": dict(path=(1, 16), mid=(6, 0.45), az=(14, 19, 22, 25), impact=17, shock=(17, 31), shake=(17, 26),
                  sw=((19, 33), (21, 35)), ban=(23, 33, 36), sweep=(40, 60), url=(52, 64), end=75),
}[VARIANT]

if not BACKGROUND:
    # stop any old background render and keep a copy of this script on disk
    try:
        import subprocess
        subprocess.run(["powershell", "-NoProfile", "-Command",
                        "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*render_all.py*' } | "
                        "ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"], timeout=30)
    except Exception as e:
        print("kill skip", e)

# ---------------- clean ----------------
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights,
             bpy.data.cameras, bpy.data.particles, bpy.data.node_groups):
    for b in list(coll):
        if b.users == 0:
            coll.remove(b)
scn = bpy.context.scene
random.seed(7)

def link(o):
    scn.collection.objects.link(o); return o

def mat(name, color, metal=0.0, rough=0.3, emit=None, emit_str=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    for k, v in (("Base Color", color), ("Metallic", metal), ("Roughness", rough),
                 ("Coat Weight", coat), ("Coat Roughness", 0.05)):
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
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = color
    em.inputs["Strength"].default_value = strength
    if fade:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
        mx.name = "FADE"; mx.inputs["Fac"].default_value = 1.0
        nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs["Surface"])
        for attr, val in (("surface_render_method", 'BLENDED'), ("blend_method", 'BLEND')):
            try: setattr(m, attr, val)
            except Exception: pass
    else:
        nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m

M_CHROME = mat("AZ_Chrome", (0.92, 0.93, 0.96, 1), 1.0, 0.10)
M_EDGE = mat("AZ_Maroon_Edge", (0.32, 0.02, 0.07, 1), 0.6, 0.25, (0.55, 0.03, 0.10, 1), 0.6, coat=1.0)
M_GOLD = mat("AZ_Gold", (1.0, 0.66, 0.25, 1), 1.0, 0.18, (1.0, 0.66, 0.25, 1), 0.35)
M_BANNER = mat("AZ_Banner", (0.09, 0.0, 0.015, 1), 0.55, 0.28, coat=0.5)
M_CREAM = mat("AZ_Cream", (1.0, 0.86, 0.62, 1), 1.0, 0.15)
M_WHITE = mat("Ball_White", (0.95, 0.95, 0.95, 1), 0.0, 0.25, coat=0.6)
M_BLACK = mat("Ball_Black", (0.02, 0.02, 0.025, 1), 0.0, 0.3, coat=0.6)
M_SEAM = mat("Ball_Seam", (0.01, 0.01, 0.01, 1), 0.0, 0.6)
M_FLOOR = mat("AZ_Floor", (0.02, 0.004, 0.008, 1), 0.7, 0.14)
M_TRAIL = emis_mat("AZ_Trail", (1.0, 0.75, 0.4, 1), 9.0)
M_SHOCK = emis_mat("AZ_Shock", (1.0, 0.72, 0.38, 1), 12.0, fade=True)
M_SPARK = emis_mat("AZ_Spark", (1.0, 0.7, 0.3, 1), 30.0)

def font(names=("ariblk.ttf", "impact.ttf", "arialbd.ttf")):
    for f in names:
        p = os.path.join("C:\\Windows\\Fonts", f)
        if os.path.exists(p):
            return bpy.data.fonts.load(p, check_existing=True)
    return None
FONT = font(); FONT_URL = font(("arialbd.ttf", "ariblk.ttf"))

ROOT = link(bpy.data.objects.new("AZ_LOGO", None))

def text_obj(name, body, size, extrude, bevel, shear, material, offset=0.0, parent=None, fnt=None):
    c = bpy.data.curves.new(name, 'FONT'); c.body = body
    f = fnt or FONT
    if f: c.font = f
    c.size = size; c.extrude = extrude; c.bevel_depth = bevel; c.bevel_resolution = 4
    c.shear = shear; c.offset = offset; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    o = link(bpy.data.objects.new(name, c)); o.data.materials.append(material)
    o.rotation_euler = (math.radians(90), 0, 0); o.parent = parent or ROOT
    return o

AZ = text_obj("AZ_Letters", "AZ", 2.85, 0.32, 0.05, 0.28, M_CHROME)
AZ_POS = (-0.8, 0.0, 0.5); AZ.location = AZ_POS
AZ_OUT = text_obj("AZ_Outline", "AZ", 2.85, 0.20, 0.03, 0.28, M_EDGE, offset=0.09, parent=AZ)
AZ_OUT.rotation_euler = (0, 0, 0); AZ_OUT.location = (0, 0, -0.22)

# ---------------- football ----------------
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
    sub = o.modifiers.new("Sub", 'SUBSURF'); sub.subdivision_type = 'SIMPLE'; sub.levels = 2; sub.render_levels = 4
    cast = o.modifiers.new("Cast", 'CAST'); cast.factor = 1.0
    s = radius / 4.96; o.scale = (s, s, s); o.parent = ROOT
    return o

BALL = football("AZ_Ball", 1.35)
BALL_END = (2.85, 0.15, 0.75)

# kick arc (ball follows it, trail draws along it)
def curve_obj(name, pts, bevel, material):
    cv = bpy.data.curves.new(name, 'CURVE'); cv.dimensions = '3D'
    sp = cv.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co; bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
    cv.bevel_depth = bevel; cv.bevel_resolution = 6; cv.resolution_u = 32
    try: cv.use_fill_caps = True
    except Exception: pass
    o = link(bpy.data.objects.new(name, cv)); o.data.materials.append(material); o.parent = ROOT
    return o

ARC_PTS = [(-10.0, 9.0, -4.0), (-5.0, 4.5, 4.6), (0.8, 1.6, 3.6), BALL_END]
ARC = curve_obj("AZ_KickArc", ARC_PTS, 0.0, M_TRAIL); ARC.hide_render = True; ARC.data.use_path = True
TRAIL = curve_obj("AZ_Trail", ARC_PTS, 0.05, M_TRAIL)
for attr in ("bevel_factor_mapping_start", "bevel_factor_mapping_end"):
    try: setattr(TRAIL.data, attr, 'SPLINE')
    except Exception: pass
BALL.location = (0, 0, 0)
fp = BALL.constraints.new('FOLLOW_PATH'); fp.target = ARC; fp.use_fixed_location = True; fp.use_curve_follow = False

SW = curve_obj("AZ_Swoosh", [(-4.6, 0.6, -0.9), (-1.2, 0.9, -1.75), (3.0, 0.9, -1.05), (4.55, 0.3, 1.6)], 0.085, M_GOLD)
SW2 = curve_obj("AZ_Swoosh2", [(-4.6, 0.6, -0.9), (-1.2, 0.9, -1.75), (3.0, 0.9, -1.05), (4.55, 0.3, 1.6)], 0.035, M_EDGE)
SW2.location = (0.1, 0.25, 0.32)

def banner(name, w, h, d, m, skew=0.35, parent=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w; v.co.y *= d; v.co.z *= h; v.co.x += v.co.z * skew
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.data.materials.append(m)
    bv = o.modifiers.new("Bevel", 'BEVEL'); bv.width = 0.04; bv.segments = 3
    o.parent = parent or ROOT
    return o

BAN = banner("AZ_Banner", 4.6, 0.82, 0.22, M_BANNER); BAN_POS = (-0.35, -0.05, -1.25); BAN.location = BAN_POS
BAN_G = banner("AZ_BannerGold", 4.78, 0.98, 0.14, M_GOLD, parent=BAN); BAN_G.location = (0, 0.08, 0)
SPORT = text_obj("AZ_SPORT", "SPORT", 0.78, 0.07, 0.015, 0.25, M_CREAM, parent=BAN)
SPORT.location = (0.05, -0.14, -0.02); SPORT.data.space_character = 1.12
URL = text_obj("AZ_URL", "azsport.net", 0.42, 0.03, 0.008, 0.0, M_CREAM, fnt=FONT_URL)
URL_POS = (-0.35, -0.3, -2.15); URL.location = URL_POS
URL.data.space_character = 1.25

# shockwave ring (flat glowing band that expands and fades)
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=False, radius=1.0, segments=96)
ret = bmesh.ops.extrude_edge_only(bm, edges=bm.edges[:])
for v in [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]:
    v.co *= 1.12
me = bpy.data.meshes.new("AZ_Shock"); bm.to_mesh(me); bm.free()
SHOCK = link(bpy.data.objects.new("AZ_Shock", me))
SHOCK.data.materials.append(M_SHOCK)
SHOCK.rotation_euler = (math.radians(90), 0, 0); SHOCK.parent = ROOT
SHOCK.location = (AZ_POS[0], -0.4, AZ_POS[2])

# gold sparks (particles from a hidden emitter at the letters)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.035, location=(0, 60, 0))
SPARK = bpy.context.active_object; SPARK.name = "AZ_Spark"; SPARK.data.materials.append(M_SPARK)
if "noparticles" not in FLAGS:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.7, location=(AZ_POS[0], -0.2, AZ_POS[2]))
    EMIT = bpy.context.active_object; EMIT.name = "AZ_SparkEmitter"
    EMIT.show_instancer_for_render = False; EMIT.show_instancer_for_viewport = False
    ps_mod = EMIT.modifiers.new("Sparks", 'PARTICLE_SYSTEM'); ps = ps_mod.particle_system.settings
    for k, v in (("count", 260), ("frame_end", T["impact"] + 3), ("frame_start", T["impact"]),
                 ("lifetime", 30), ("lifetime_random", 0.6), ("emit_from", 'FACE'), ("normal_factor", 5.0),
                 ("factor_random", 3.0), ("object_align_factor", (0, -2.0, 0)), ("render_type", 'OBJECT'),
                 ("instance_object", SPARK), ("particle_size", 1.0), ("size_random", 0.7),
                 ("use_dynamic_rotation", True), ("display_method", 'RENDER')):
        try: setattr(ps, k, v)
        except Exception as e: print("particle", k, e)
    try: ps.effector_weights.gravity = 0.25
    except Exception: pass

# floor, backdrop glow, haze volume
me = bpy.data.meshes.new("AZ_Floor")
me.from_pydata([(-40, -20, 0), (40, -20, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)])
FLOOR = link(bpy.data.objects.new("AZ_Floor", me)); FLOOR.location = (0, 0, -2.55); FLOOR.data.materials.append(M_FLOOR)

me = bpy.data.meshes.new("AZ_Backdrop")
me.from_pydata([(-30, 0, -10), (30, 0, -10), (30, 0, 30), (-30, 0, 30)], [], [(0, 1, 2, 3)])
BG = link(bpy.data.objects.new("AZ_Backdrop", me)); BG.location = (0, 7, 0)
mb = bpy.data.materials.new("AZ_BackGlow"); mb.use_nodes = True
nt = mb.node_tree; nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (0.09, 0.09, 0.15); mp.inputs["Location"].default_value = (0, 0, -0.05)
gr = nt.nodes.new("ShaderNodeTexGradient"); gr.gradient_type = 'SPHERICAL'
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.003, 0.0005, 0.001, 1)
ramp.color_ramp.elements[1].position = 0.92; ramp.color_ramp.elements[1].color = (0.36, 0.015, 0.06, 1)
nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], gr.inputs["Vector"])
nt.links.new(gr.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
em.inputs["Strength"].default_value = 0.85; nt.links.new(em.outputs[0], out.inputs["Surface"])
BG.data.materials.append(mb)

if "vol" in FLAGS:
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 3))
    HAZE = bpy.context.active_object; HAZE.name = "AZ_Haze"; HAZE.scale = (30, 26, 12)
    mv = bpy.data.materials.new("AZ_HazeVol"); mv.use_nodes = True
    vn = mv.node_tree; vn.nodes.clear()
    vo = vn.nodes.new("ShaderNodeOutputMaterial"); pv = vn.nodes.new("ShaderNodeVolumePrincipled")
    pv.inputs["Density"].default_value = 0.012; pv.inputs["Color"].default_value = (1.0, 0.85, 0.8, 1)
    if "Anisotropy" in pv.inputs: pv.inputs["Anisotropy"].default_value = 0.55
    vn.links.new(pv.outputs[0], vo.inputs["Volume"]); HAZE.data.materials.append(mv)

# world: dark for camera, bright gradient for chrome reflections
w = scn.world or bpy.data.worlds.new("World"); scn.world = w; w.use_nodes = True
wn = w.node_tree; wn.nodes.clear()
wo = wn.nodes.new("ShaderNodeOutputWorld"); mix = wn.nodes.new("ShaderNodeMixShader"); lp = wn.nodes.new("ShaderNodeLightPath")
bg_dark = wn.nodes.new("ShaderNodeBackground"); bg_dark.inputs["Color"].default_value = (0.006, 0.001, 0.002, 1)
bg_ref = wn.nodes.new("ShaderNodeBackground"); bg_ref.inputs["Strength"].default_value = 1.4
wtc = wn.nodes.new("ShaderNodeTexCoord"); sep = wn.nodes.new("ShaderNodeSeparateXYZ")
mr = wn.nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = -1.0; mr.inputs["From Max"].default_value = 1.0
wr = wn.nodes.new("ShaderNodeValToRGB"); el = wr.color_ramp.elements
el[0].position = 0.0; el[0].color = (0.06, 0.01, 0.02, 1); el[1].position = 1.0; el[1].color = (0.8, 0.8, 0.85, 1)
for pos, col in ((0.44, (0.02, 0.004, 0.008, 1)), (0.50, (1.0, 0.97, 0.93, 1)), (0.555, (0.03, 0.006, 0.01, 1)),
                 (0.72, (0.35, 0.05, 0.09, 1)), (0.86, (1.0, 0.72, 0.35, 1))):
    e = el.new(pos); e.color = col
wn.links.new(wtc.outputs["Generated"], sep.inputs[0]); wn.links.new(sep.outputs["Z"], mr.inputs["Value"])
wn.links.new(mr.outputs["Result"], wr.inputs["Fac"]); wn.links.new(wr.outputs["Color"], bg_ref.inputs["Color"])
wn.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
wn.links.new(bg_ref.outputs[0], mix.inputs[1]); wn.links.new(bg_dark.outputs[0], mix.inputs[2])
wn.links.new(mix.outputs[0], wo.inputs["Surface"])

# ---------------- lights ----------------
def aim(o, target):
    d = Vector(target) - o.location
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

def area(name, loc, power, color, size, sy=None):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = power; ld.color = color
    ld.shape = 'RECTANGLE'; ld.size = size; ld.size_y = sy or size
    try: ld.volume_factor = 0.0
    except Exception: pass
    o = link(bpy.data.objects.new(name, ld)); o.location = loc; aim(o, (0, 0, 0)); return o

def spot(name, loc, target, power, color, size_deg=22):
    ld = bpy.data.lights.new(name, 'SPOT'); ld.energy = power; ld.color = color
    ld.spot_size = math.radians(size_deg); ld.spot_blend = 0.35
    try: ld.shadow_soft_size = 0.15
    except Exception: pass
    o = link(bpy.data.objects.new(name, ld)); o.location = loc; aim(o, target); return o

area("Key", (-4, -7, 5), 1600, (1, 0.96, 0.92), 5)
area("RimMaroon", (6, 3, 3), 2500, (1, 0.12, 0.2), 4)
area("RimGold", (-6, 3, 1.6), 1300, (1, 0.7, 0.3), 3)  # kept above the floor (z=-2.55) so it never clips into it
area("Fill", (2, -8, -1), 350, (0.9, 0.9, 1), 6)
SWEEP = area("Sweep", (-9, -3.5, 0.5), 0, (1, 1, 1), 0.12, 9)
SWEEP.rotation_euler = (math.radians(90), 0, math.radians(-12))
def beam_mat():
    m = bpy.data.materials.new("AZ_Beam"); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.82, 0.62, 1)
    em.inputs["Strength"].default_value = 2.2
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    pw = nt.nodes.new("ShaderNodeMath"); pw.operation = 'POWER'; pw.inputs[1].default_value = 3.0
    tc = nt.nodes.new("ShaderNodeTexCoord"); sp_ = nt.nodes.new("ShaderNodeSeparateXYZ")
    rp = nt.nodes.new("ShaderNodeValToRGB"); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0, 0, 0, 1); e[1].position = 1.0; e[1].color = (0, 0, 0, 1)
    m1 = e.new(0.35); m1.color = (0.30, 0.30, 0.30, 1); m2 = e.new(0.85); m2.color = (0.55, 0.55, 0.55, 1)
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = 'MULTIPLY'
    nt.links.new(lw.outputs["Facing"], inv.inputs[1]); nt.links.new(inv.outputs[0], pw.inputs[0])
    nt.links.new(tc.outputs["Generated"], sp_.inputs[0]); nt.links.new(sp_.outputs["Z"], rp.inputs["Fac"])
    nt.links.new(pw.outputs[0], mul.inputs[0]); nt.links.new(rp.outputs["Color"], mul.inputs[1])
    nt.links.new(mul.outputs[0], mx.inputs["Fac"])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs["Surface"])
    for attr, val in (("surface_render_method", 'BLENDED'), ("blend_method", 'BLEND'), ("use_backface_culling", True)):
        try: setattr(m, attr, val)
        except Exception: pass
    return m
M_BEAM = beam_mat()
def beam(name, top, bottom, r_base):
    top, bottom = Vector(top), Vector(bottom)
    d = top - bottom
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r_base, radius2=0.08, depth=d.length,
                                    location=(bottom + top) / 2)
    o = bpy.context.active_object; o.name = name
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(M_BEAM)
    for poly in o.data.polygons: poly.use_smooth = True
    if hasattr(o, "visible_shadow"): o.visible_shadow = False
    return o
for i, (top, bot, rb) in enumerate((((-7.5, 6.0, 10), (-2.6, 1.5, -2.55), 1.7), ((-3.6, 6.5, 10.5), (-0.6, 2.5, -2.55), 1.3),
                                     ((3.6, 6.5, 10.5), (0.6, 2.5, -2.55), 1.3), ((7.5, 6.0, 10), (2.6, 1.5, -2.55), 1.7))):
    beam("AZ_Beam%d" % i, top, bot, rb)
spot("TopL", (-6.5, 4, 9), (-1, 0, 0), 900, (1, 0.85, 0.7), 40)
spot("TopR", (6.5, 4, 9), (1, 0, 0), 900, (1, 0.85, 0.7), 40)

# ---------------- camera ----------------
cd = bpy.data.cameras.new("Cam"); cd.lens = 40
CAM = link(bpy.data.objects.new("Cam", cd)); scn.camera = CAM
CAM.rotation_euler = (math.radians(90), 0, 0)
DIST = 12.5 if ASPECT == "16x9" else 20.5
CAM_END = (0, -DIST, -0.2); CAM_START = (0.6, -DIST - 2.2, 0.1)

# ---------------- animation ----------------
def K(o, path, f, val):
    setattr(o, path, val); o.keyframe_insert(data_path=path, frame=f)

def KN(sock, f, val):
    sock.default_value = val; sock.keyframe_insert("default_value", frame=f)

p0, p1 = T["path"]; mf, mv_ = T["mid"]
for fr, v in ((p0, 0.0), (mf, mv_), (p1, 1.0)):
    fp.offset_factor = v; fp.keyframe_insert("offset_factor", frame=fr)
    TRAIL.data.bevel_factor_end = v; TRAIL.data.keyframe_insert("bevel_factor_end", frame=fr)
lag = max(3, (p1 - p0) // 6)
for fr, v in ((p0, 0.0), (p0 + lag, 0.0), (mf + lag, mv_ * 0.8), (p1 + lag + 4, 1.0)):
    TRAIL.data.bevel_factor_start = v; TRAIL.data.keyframe_insert("bevel_factor_start", frame=fr)
K(BALL, "rotation_euler", p0, (0, 0, 0))
K(BALL, "rotation_euler", p1, (math.radians(-720), math.radians(260), 0))
K(BALL, "rotation_euler", T["end"], (math.radians(-790), math.radians(300), 0))
imp = T["impact"]
K(BALL, "location", p1, (0, 0, 0)); K(BALL, "location", p1 + 3, (0.12, -0.08, -0.14)); K(BALL, "location", p1 + 8, (0, 0, 0))

a0, a1, a2, a3 = T["az"]
K(AZ, "scale", 1, (0.001,) * 3); K(AZ, "scale", a0, (0.001,) * 3)
K(AZ, "scale", a1, (1.2, 1.2, 1.2)); K(AZ, "scale", a2, (0.95, 0.95, 0.95)); K(AZ, "scale", a3, (1, 1, 1))
K(AZ, "location", a0, (AZ_POS[0], -3.0, AZ_POS[2])); K(AZ, "location", a1, AZ_POS)

s0, s1 = T["shock"]
K(SHOCK, "scale", 1, (0.001,) * 3); K(SHOCK, "scale", s0, (0.3, 0.3, 0.3)); K(SHOCK, "scale", s1, (7.5, 7.5, 7.5))
fade = M_SHOCK.node_tree.nodes["FADE"].inputs["Fac"]
KN(fade, 1, 0.0); KN(fade, s0, 0.0); KN(fade, s0 + 1, 1.0); KN(fade, s1, 0.0)

h0, h1 = T["shake"]
for fr in range(1, T["end"] + 1):
    t = fr / T["end"]
    base = Vector(CAM_START).lerp(Vector(CAM_END), 1 - (1 - t) ** 2)
    if h0 <= fr <= h1:
        k = (1 - (fr - h0) / (h1 - h0)) * 0.12
        base += Vector((random.uniform(-k, k), 0, random.uniform(-k, k)))
    if fr in (1, T["end"]) or h0 - 1 <= fr <= h1 + 1 or fr % 10 == 0:
        K(CAM, "location", fr, tuple(base))

for c, (b0, b1) in ((SW.data, T["sw"][0]), (SW2.data, T["sw"][1])):
    c.bevel_factor_end = 0.0; c.keyframe_insert("bevel_factor_end", frame=1)
    c.keyframe_insert("bevel_factor_end", frame=b0)
    c.bevel_factor_end = 1.0; c.keyframe_insert("bevel_factor_end", frame=b1)

n0, n1, n2 = T["ban"]
K(BAN, "location", 1, (BAN_POS[0], BAN_POS[1], -4.2)); K(BAN, "location", n0, (BAN_POS[0], BAN_POS[1], -4.2))
K(BAN, "location", n1, (BAN_POS[0], BAN_POS[1], BAN_POS[2] + 0.07)); K(BAN, "location", n2, BAN_POS)
K(BAN, "scale", n0, (0.6, 1, 0.6)); K(BAN, "scale", n1, (1, 1, 1))

w0, w1 = T["sweep"]
K(SWEEP, "location", w0, (-9, -3.5, 0.5)); K(SWEEP, "location", w1, (9, -3.5, 0.5))
sd = SWEEP.data
for fr, v in ((1, 0), (w0, 0), (w0 + 4, 900), (w1 - 4, 900), (w1, 0)):
    sd.energy = v; sd.keyframe_insert("energy", frame=fr)

u0, u1 = T["url"]
K(URL, "scale", 1, (0.001,) * 3); K(URL, "scale", u0, (0.001,) * 3); K(URL, "scale", u1, (1, 1, 1))
K(URL, "location", u0, (URL_POS[0], URL_POS[1], URL_POS[2] - 0.4)); K(URL, "location", u1, URL_POS)

# ---------------- render settings ----------------
r = scn.render
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try: r.engine = eng; break
    except Exception: pass
ee = scn.eevee
for k, v in (("taa_render_samples", SAMPLES), ("use_raytracing", "nort" not in FLAGS), ("use_volumetric_shadows", True),
             ("volumetric_tile_size", '8'), ("volumetric_samples", 48), ("volumetric_end", 40.0),
             ("use_motion_blur", True), ("motion_blur_shutter", 0.6)):
    try: setattr(ee, k, v)
    except Exception: pass
for k, v in (("use_motion_blur", True), ("motion_blur_shutter", 0.6)):
    try: setattr(r, k, v)
    except Exception: pass
try:
    scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Punchy'
except Exception: pass
r.resolution_x, r.resolution_y = (1920, 1080) if ASPECT == "16x9" else (1080, 1920)
r.resolution_percentage = 100; r.fps = 30
scn.frame_start = 1; scn.frame_end = T["end"]

def setup_glare():
    try:
        if hasattr(scn, "compositing_node_group"):
            ng = bpy.data.node_groups.new("AZ_Comp", "CompositorNodeTree")
            ng.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
            scn.compositing_node_group = ng
            rl = ng.nodes.new("CompositorNodeRLayers"); go = ng.nodes.new("NodeGroupOutput")
            gl = ng.nodes.new("CompositorNodeGlare")
            for k, v in (("Type", "Bloom"), ("Quality", "High"), ("Threshold", 0.9), ("Strength", 0.5), ("Size", 0.6)):
                if k in gl.inputs:
                    try: gl.inputs[k].default_value = v
                    except Exception: pass
            try: gl.glare_type = 'BLOOM'
            except Exception: pass
            ng.links.new(rl.outputs["Image"], gl.inputs["Image"]); ng.links.new(gl.outputs[0], go.inputs[0])
        else:
            scn.use_nodes = True; t = scn.node_tree
            rl = t.nodes.get("Render Layers") or t.nodes.new("CompositorNodeRLayers")
            co = t.nodes.get("Composite") or t.nodes.new("CompositorNodeComposite")
            gl = t.nodes.new("CompositorNodeGlare")
            try: gl.glare_type = 'BLOOM'
            except Exception: gl.glare_type = 'FOG_GLOW'
            t.links.new(rl.outputs["Image"], gl.inputs["Image"]); t.links.new(gl.outputs["Image"], co.inputs["Image"])
    except Exception as e:
        print("glare skip:", e)
setup_glare()

def render_video(name):
    try: r.image_settings.media_type = 'VIDEO'
    except Exception: pass
    r.image_settings.file_format = 'FFMPEG'
    r.ffmpeg.format = 'MPEG4'; r.ffmpeg.codec = 'H264'; r.ffmpeg.constant_rate_factor = 'HIGH'
    tmp = os.path.join(OUT, "_rendering_" + name + "_")
    r.filepath = tmp
    bpy.ops.render.render(animation=True)
    for f in os.listdir(OUT):
        if f.startswith("_rendering_" + name):
            dst = os.path.join(OUT, name + ".mp4")
            if os.path.exists(dst): os.remove(dst)
            os.replace(os.path.join(OUT, f), dst)

log("scene built")
if BACKGROUND and MODE == "video":
    render_video("AZ_logo_v2_%s_%s" % (VARIANT, ASPECT))
    log("video done")
else:
    r.image_settings.file_format = 'PNG'
    r.resolution_percentage = 50
    tag = "_".join(sorted(FLAGS)) or "full"
    for fr in (T["path"][0] + (T["path"][1] - T["path"][0]) // 2, T["impact"] + 3, T["end"]):
        scn.frame_set(fr)
        r.filepath = os.path.join(OUT, "v2_check_%s_f%03d.png" % (tag, fr))
        bpy.ops.render.render(write_still=True)
        log("rendered", r.filepath)
    r.resolution_percentage = 100
    log("checks done")

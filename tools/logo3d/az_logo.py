# AZ SPORT — شعار متحرك ثلاثي الأبعاد (Blender 4.2+/5.x)
# يُلصق في تبويب Scripting ثم Run. غيّر VARIANT لإنتاج وضعية أخرى.
#   hero  = 5 ث دخول كامل (كرة تطير + AZ يرتطم + قوس ذهبي يُرسم + شريط SPORT + لمعة)
#   sting = 2 ث نسخة قصيرة للشورتس
#   loop  = 6 ث حلقة ثابتة بلا بداية/نهاية (للبث والخلفيات)
import bpy, bmesh, math, os
from mathutils import Vector

VARIANT = "hero"
RENDER_ANIMATION = False          # True = يصدّر الفيديو بعد البناء
RES = (1920, 1080)
OUT_DIR = os.path.join(os.path.expanduser("~"), "Videos", "AZ_LOGO")

MAROON = (0.32, 0.02, 0.07, 1)
MAROON_GLOW = (0.55, 0.03, 0.10, 1)
GOLD = (1.0, 0.66, 0.25, 1)
CHROME = (0.92, 0.93, 0.96, 1)
CREAM = (1.0, 0.86, 0.62, 1)

# ---------- تنظيف ----------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
    for b in list(coll):
        if b.users == 0:
            coll.remove(b)
scn = bpy.context.scene

def link(o):
    if o.name not in scn.collection.objects:
        scn.collection.objects.link(o)
    return o

def mat(name, color, metal=0.0, rough=0.3, emit=None, emit_str=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    def s(key, val):
        if key in p.inputs:
            p.inputs[key].default_value = val
    s("Base Color", color); s("Metallic", metal); s("Roughness", rough)
    s("Coat Weight", coat); s("Coat Roughness", 0.05)
    if emit:
        s("Emission Color", emit); s("Emission", emit); s("Emission Strength", emit_str)
    return m

M_CHROME = mat("AZ_Chrome", CHROME, 1.0, 0.10)
M_EDGE = mat("AZ_Maroon_Edge", MAROON, 0.6, 0.25, MAROON_GLOW, 0.6, coat=1.0)
M_GOLD = mat("AZ_Gold", GOLD, 1.0, 0.18, GOLD, 0.35)
M_BANNER = mat("AZ_Banner", (0.09, 0.0, 0.015, 1), 0.55, 0.28, coat=0.5)
M_CREAM = mat("AZ_Cream", CREAM, 1.0, 0.15)
M_WHITE = mat("Ball_White", (0.95, 0.95, 0.95, 1), 0.0, 0.25, coat=0.6)
M_BLACK = mat("Ball_Black", (0.02, 0.02, 0.025, 1), 0.0, 0.3, coat=0.6)
M_SEAM = mat("Ball_Seam", (0.01, 0.01, 0.01, 1), 0.0, 0.6)

def font():
    for f in ("ariblk.ttf", "impact.ttf", "arialbd.ttf"):
        p = os.path.join("C:\\Windows\\Fonts", f)
        if os.path.exists(p):
            return bpy.data.fonts.load(p, check_existing=True)
    return None
FONT = font()

ROOT = link(bpy.data.objects.new("AZ_LOGO", None))

def text_obj(name, body, size, extrude, bevel, shear, material, offset=0.0):
    c = bpy.data.curves.new(name, 'FONT')
    c.body = body
    if FONT: c.font = FONT
    c.size = size; c.extrude = extrude; c.bevel_depth = bevel; c.bevel_resolution = 4
    c.shear = shear; c.offset = offset
    c.align_x = 'CENTER'; c.align_y = 'CENTER'
    o = link(bpy.data.objects.new(name, c))
    o.data.materials.append(material)
    o.rotation_euler = (math.radians(90), 0, 0)
    o.parent = ROOT
    return o

# ---------- AZ ----------
AZ = text_obj("AZ_Letters", "AZ", 2.85, 0.32, 0.05, 0.28, M_CHROME)
AZ.location = (-0.8, 0.0, 0.5)
AZ_OUT = text_obj("AZ_Outline", "AZ", 2.85, 0.20, 0.03, 0.28, M_EDGE, offset=0.09)
AZ_OUT.location = (-0.75, 0.22, 0.45)
AZ_OUT.parent = AZ; AZ_OUT.location = (0, 0, -0.22)
AZ_OUT.rotation_euler = (0, 0, 0)

# ---------- الكرة (عشريني مبتور) ----------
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
    for p in pts:
        bm.verts.new(p)
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    for key in ("geom_interior", "geom_unused"):
        bmesh.ops.delete(bm, geom=[g for g in res.get(key, []) if g.is_valid], context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=0.02, verts=bm.verts[:], edges=bm.edges[:])
    panels = bm.faces[:]
    kind = {f: (1 if len(f.verts) == 5 else 0) for f in panels}
    r1 = bmesh.ops.inset_individual(bm, faces=panels, thickness=0.05, depth=0.035)["faces"]
    r2 = bmesh.ops.inset_individual(bm, faces=panels, thickness=0.06, depth=0.0)["faces"]
    r3 = bmesh.ops.inset_individual(bm, faces=panels, thickness=0.04, depth=0.0)["faces"]
    for f in bm.faces: f.material_index = 2          # الخياطة
    for f in panels: f.material_index = kind[f]      # سداسي أبيض / خماسي أسود
    def take(ring, src):
        s_ = set(src)
        for f in ring:
            for e in f.edges:
                for g in e.link_faces:
                    if g in s_: f.material_index = g.material_index
    take(r3, panels); take(r2, r3)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    o = link(bpy.data.objects.new(name, me))
    for m in (M_WHITE, M_BLACK, M_SEAM):
        o.data.materials.append(m)
    sub = o.modifiers.new("Sub", 'SUBSURF'); sub.subdivision_type = 'SIMPLE'; sub.levels = 3; sub.render_levels = 4
    cast = o.modifiers.new("Cast", 'CAST'); cast.factor = 1.0
    s = radius / 4.96
    o.scale = (s, s, s)
    o.parent = ROOT
    return o

BALL = football("AZ_Ball", 1.35)
BALL.location = (2.85, 0.15, 0.75)

# ---------- القوس الذهبي ----------
cv = bpy.data.curves.new("AZ_Swoosh", 'CURVE'); cv.dimensions = '3D'
sp = cv.splines.new('BEZIER'); sp.bezier_points.add(3)
P = [(-4.6, 0.6, -0.9), (-1.2, 0.9, -1.75), (3.0, 0.9, -1.05), (4.55, 0.3, 1.6)]
for bp, co in zip(sp.bezier_points, P):
    bp.co = co; bp.handle_left_type = bp.handle_right_type = 'AUTO'
cv.bevel_depth = 0.085; cv.bevel_resolution = 6
cv.use_fill_caps = True
cv.bevel_factor_start = 0.0; cv.bevel_factor_end = 1.0
SW = link(bpy.data.objects.new("AZ_Swoosh", cv))
SW.data.materials.append(M_GOLD); SW.parent = ROOT
# قوس ثانٍ أرفع (عمق)
cv2 = cv.copy(); cv2.bevel_depth = 0.035
SW2 = link(bpy.data.objects.new("AZ_Swoosh2", cv2)); SW2.parent = ROOT
SW2.location = (0.1, 0.25, 0.32); SW2.data.materials.clear(); SW2.data.materials.append(M_EDGE)

# ---------- شريط SPORT ----------
def banner(name, w, h, d, m, skew=0.35):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w; v.co.y *= d; v.co.z *= h
        v.co.x += v.co.z * skew
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.data.materials.append(m)
    bv = o.modifiers.new("Bevel", 'BEVEL'); bv.width = 0.04; bv.segments = 3
    o.parent = ROOT
    return o

BAN = banner("AZ_Banner", 4.6, 0.82, 0.22, M_BANNER)
BAN.location = (-0.35, -0.05, -1.25)
BAN_G = banner("AZ_BannerGold", 4.78, 0.98, 0.14, M_GOLD); BAN_G.parent = BAN
BAN_G.location = (0, 0.08, 0)
SPORT = text_obj("AZ_SPORT", "SPORT", 0.78, 0.07, 0.015, 0.25, M_CREAM)
SPORT.parent = BAN; SPORT.location = (0.05, -0.14, -0.02)
SPORT.data.space_character = 1.12

# ---------- الخلفية والتوهج ----------
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 6, 0), rotation=(math.radians(90), 0, 0))
BG = bpy.context.active_object; BG.name = "AZ_Backdrop"
mb = bpy.data.materials.new("AZ_BackGlow"); mb.use_nodes = True
nt = mb.node_tree; nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
em = nt.nodes.new("ShaderNodeEmission")
tc = nt.nodes.new("ShaderNodeTexCoord")
mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.10, 0.10, 0.17)
gr = nt.nodes.new("ShaderNodeTexGradient"); gr.gradient_type = 'SPHERICAL'
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.004, 0.001, 0.002, 1)
ramp.color_ramp.elements[1].position = 0.92
ramp.color_ramp.elements[1].color = (0.36, 0.015, 0.06, 1)
nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
nt.links.new(mp.outputs["Vector"], gr.inputs["Vector"])
nt.links.new(gr.outputs["Fac"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
em.inputs["Strength"].default_value = 0.85
nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
BG.data.materials.append(mb)

# عالم: داكن للكاميرا، وتدرّج لامع للانعكاسات (يعطي الكروم بريقه)
w = scn.world or bpy.data.worlds.new("World"); scn.world = w; w.use_nodes = True
wn = w.node_tree; wn.nodes.clear()
wo = wn.nodes.new("ShaderNodeOutputWorld")
mix = wn.nodes.new("ShaderNodeMixShader")
lp = wn.nodes.new("ShaderNodeLightPath")
bg_dark = wn.nodes.new("ShaderNodeBackground"); bg_dark.inputs["Color"].default_value = (0.01, 0.002, 0.004, 1)
bg_ref = wn.nodes.new("ShaderNodeBackground"); bg_ref.inputs["Strength"].default_value = 1.4
wtc = wn.nodes.new("ShaderNodeTexCoord"); sep = wn.nodes.new("ShaderNodeSeparateXYZ")
mr = wn.nodes.new("ShaderNodeMapRange")
mr.inputs["From Min"].default_value = -1.0; mr.inputs["From Max"].default_value = 1.0
wr = wn.nodes.new("ShaderNodeValToRGB"); el = wr.color_ramp.elements
el[0].position = 0.0; el[0].color = (0.06, 0.01, 0.02, 1)     # أرضية مارون داكن
el[1].position = 1.0; el[1].color = (0.8, 0.8, 0.85, 1)       # سماء فاتحة
for pos, col in ((0.44, (0.02, 0.004, 0.008, 1)), (0.50, (1.0, 0.97, 0.93, 1)),
                 (0.555, (0.03, 0.006, 0.01, 1)), (0.72, (0.35, 0.05, 0.09, 1)),
                 (0.86, (1.0, 0.72, 0.35, 1))):
    e = el.new(pos); e.color = col
wn.links.new(wtc.outputs["Generated"], sep.inputs[0])
wn.links.new(sep.outputs["Z"], mr.inputs["Value"])
wn.links.new(mr.outputs["Result"], wr.inputs["Fac"])
wn.links.new(wr.outputs["Color"], bg_ref.inputs["Color"])
wn.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
wn.links.new(bg_ref.outputs["Background"], mix.inputs[1])
wn.links.new(bg_dark.outputs["Background"], mix.inputs[2])
wn.links.new(mix.outputs["Shader"], wo.inputs["Surface"])

# ---------- الإضاءة ----------
def area(name, loc, power, color, size, sx=None):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = power; ld.color = color[:3]
    ld.shape = 'RECTANGLE'; ld.size = size; ld.size_y = sx or size
    o = link(bpy.data.objects.new(name, ld)); o.location = loc
    d = Vector((0, 0, 0)) - Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o
area("Key", (-4, -7, 5), 1600, (1, 0.96, 0.92), 5)
area("RimMaroon", (6, 3, 3), 2500, (1, 0.12, 0.2), 4)
area("RimGold", (-6, 3, -2), 1800, (1, 0.7, 0.3), 4)
area("Fill", (2, -8, -1), 350, (0.9, 0.9, 1), 6)
SWEEP = area("Sweep", (-9, -3.5, 0.5), 0, (1, 1, 1), 0.25, 9)
SWEEP.rotation_euler = (math.radians(90), 0, math.radians(-15))

# ---------- الكاميرا ----------
cd = bpy.data.cameras.new("Cam"); cd.lens = 44
CAM = link(bpy.data.objects.new("Cam", cd)); CAM.location = (0, -12.5, 0.15)
CAM.rotation_euler = (math.radians(90), 0, 0)
scn.camera = CAM

# ---------- الحركة ----------
for o in bpy.data.objects:
    o.animation_data_clear()
for c in (cv, cv2):
    c.animation_data_clear()

def K(o, path, f, val, idx=None):
    setattr(o, path, val)
    o.keyframe_insert(data_path=path, frame=f)

def hero(t):  # t = معامل الزمن (1 = 5 ث)
    f = lambda x: max(1, round(x * t))
    end = f(150)
    # الكرة تطير من العمق وتدور
    K(BALL, "location", f(1), (9.0, 6.0, 4.0)); K(BALL, "location", f(22), (2.85, 0.15, 0.75))
    K(BALL, "location", f(27), (2.95, 0.05, 0.62)); K(BALL, "location", f(34), (2.85, 0.15, 0.75))
    K(BALL, "rotation_euler", f(1), (0, 0, 0)); K(BALL, "rotation_euler", f(34), (math.radians(-540), math.radians(200), 0))
    K(BALL, "rotation_euler", end, (math.radians(-600), math.radians(230), 0))
    # AZ يرتطم بارتداد
    s0 = (0.001,) * 3
    K(AZ, "scale", f(1), s0); K(AZ, "scale", f(14), s0)
    K(AZ, "scale", f(26), (1.18, 1.18, 1.18)); K(AZ, "scale", f(31), (0.94, 0.94, 0.94)); K(AZ, "scale", f(36), (1, 1, 1))
    K(AZ, "rotation_euler", f(14), (math.radians(90), math.radians(-25), 0)); K(AZ, "rotation_euler", f(30), (math.radians(90), 0, 0))
    # القوس يُرسم
    for c, a, b in ((cv, 26, 52), (cv2, 30, 58)):
        c.bevel_factor_end = 0.0; c.keyframe_insert("bevel_factor_end", frame=f(a))
        c.bevel_factor_end = 1.0; c.keyframe_insert("bevel_factor_end", frame=f(b))
    # الشريط يصعد
    K(BAN, "location", f(38), (-0.35, -0.05, -3.6)); K(BAN, "location", f(54), (-0.35, -0.05, -1.18)); K(BAN, "location", f(60), (-0.35, -0.05, -1.25))
    K(BAN, "scale", f(38), (0.6, 1, 0.6)); K(BAN, "scale", f(56), (1, 1, 1))
    # لمعة الضوء
    sweep_d = SWEEP.data
    K(SWEEP, "location", f(60), (-9, -3.5, 0.5)); K(SWEEP, "location", f(95), (9, -3.5, 0.5))
    sweep_d.energy = 0; sweep_d.keyframe_insert("energy", frame=f(58))
    sweep_d.energy = 4500; sweep_d.keyframe_insert("energy", frame=f(64))
    sweep_d.keyframe_insert("energy", frame=f(90)); sweep_d.energy = 0; sweep_d.keyframe_insert("energy", frame=f(97))
    # حركة كاميرا خفيفة
    K(CAM, "location", f(1), (0.6, -14.5, 0.4)); K(CAM, "location", end, (0, -12.5, 0.15))
    return end

def loop():
    end = 180
    for c in (cv, cv2):
        c.bevel_factor_end = 1.0
    K(ROOT, "rotation_euler", 1, (0, 0, math.radians(-14)))
    K(ROOT, "rotation_euler", 91, (0, 0, math.radians(14)))
    K(ROOT, "rotation_euler", 181, (0, 0, math.radians(-14)))
    K(BALL, "rotation_euler", 1, (0, 0, 0)); K(BALL, "rotation_euler", 181, (math.radians(-360), math.radians(360), 0))
    sd = SWEEP.data
    K(SWEEP, "location", 30, (-9, -3.5, 0.5)); K(SWEEP, "location", 80, (9, -3.5, 0.5))
    sd.energy = 0; sd.keyframe_insert("energy", frame=28); sd.energy = 4000; sd.keyframe_insert("energy", frame=34)
    sd.keyframe_insert("energy", frame=74); sd.energy = 0; sd.keyframe_insert("energy", frame=82)
    return end

if VARIANT == "loop":
    END = loop()
else:
    END = hero(0.4 if VARIANT == "sting" else 1.0)

# خطّية للحلقة كي لا تتوقف عند الأطراف
try:
    for o in (ROOT, BALL):
        if o.animation_data and o.animation_data.action and VARIANT == "loop":
            for fc in o.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR' if o is BALL else 'SINE'
except Exception as e:
    print("interp skip", e)

# ---------- إعدادات الريندر ----------
r = scn.render
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        r.engine = eng; break
    except Exception:
        pass
try:
    scn.eevee.taa_render_samples = 20
    scn.eevee.use_raytracing = True
except Exception:
    pass
try:
    scn.eevee.use_bloom = True; scn.eevee.bloom_intensity = 0.08
except Exception:
    pass
try:
    scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Punchy'
except Exception:
    try:
        scn.view_settings.view_transform = 'Filmic'; scn.view_settings.look = 'High Contrast'
    except Exception:
        pass
r.resolution_x, r.resolution_y = RES; r.resolution_percentage = 100
r.fps = 30; scn.frame_start = 1; scn.frame_end = END

# توهّج (Glare) في المؤلف — يدعم 4.x و5.x
def setup_glare():
    try:
        if hasattr(scn, "compositing_node_group"):
            ng = bpy.data.node_groups.new("AZ_Comp", "CompositorNodeTree")
            ng.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
            scn.compositing_node_group = ng
            rl = ng.nodes.new("CompositorNodeRLayers"); go = ng.nodes.new("NodeGroupOutput")
            gl = ng.nodes.new("CompositorNodeGlare")
            for k, v in (("Type", "Bloom"), ("Quality", "High")):
                if k in gl.inputs:
                    try: gl.inputs[k].default_value = v
                    except Exception: pass
            for k, v in (("Threshold", 0.8), ("Strength", 0.6), ("Size", 0.6)):
                if k in gl.inputs:
                    gl.inputs[k].default_value = v
            try: gl.glare_type = 'BLOOM'
            except Exception: pass
            ng.links.new(rl.outputs["Image"], gl.inputs["Image"])
            ng.links.new(gl.outputs[0], go.inputs[0])
        else:
            scn.use_nodes = True; t = scn.node_tree
            rl = t.nodes.get("Render Layers") or t.nodes.new("CompositorNodeRLayers")
            co = t.nodes.get("Composite") or t.nodes.new("CompositorNodeComposite")
            gl = t.nodes.new("CompositorNodeGlare")
            try: gl.glare_type = 'BLOOM'
            except Exception: gl.glare_type = 'FOG_GLOW'
            gl.threshold = 0.8; gl.size = 7; gl.mix = -0.6
            t.links.new(rl.outputs["Image"], gl.inputs["Image"])
            t.links.new(gl.outputs["Image"], co.inputs["Image"])
    except Exception as e:
        print("glare skip:", e)
setup_glare()

os.makedirs(OUT_DIR, exist_ok=True)
scn.frame_set(END)

# معاينة ثابتة لآخر لقطة
r.image_settings.file_format = 'PNG'
r.filepath = os.path.join(OUT_DIR, f"preview_{VARIANT}.png")
bpy.ops.render.render(write_still=True)
print("AZ preview saved:", r.filepath)

if RENDER_ANIMATION:
    ok = False
    try:
        try: r.image_settings.media_type = 'VIDEO'
        except Exception: pass
        r.image_settings.file_format = 'FFMPEG'
        r.ffmpeg.format = 'MPEG4'; r.ffmpeg.codec = 'H264'
        r.ffmpeg.constant_rate_factor = 'HIGH'
        r.filepath = os.path.join(OUT_DIR, f"AZ_logo_{VARIANT}_")
        ok = True
    except Exception as e:
        print("ffmpeg fallback PNG:", e)
        r.image_settings.file_format = 'PNG'
        r.filepath = os.path.join(OUT_DIR, f"{VARIANT}_frames", "f_")
    bpy.ops.render.render(animation=True)
    print("AZ animation done:", r.filepath)

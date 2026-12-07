# v3 (7 Dec 2026 night, team review ChatGPT+Gemini): softer floor reflections, calmer magenta, half the crowd lights, lighter glass,
#   colour only on booth base/frame, idle 90s logo on the big screen, slimmer back boards with fewer words, smaller logos, more ambient.
# v2 (7 Dec 2026, after Mohammad review): booth interiors (chair + buzzer console + big name plate), AZ logo on podium and above the screen,
# glossy stage floor, deeper lighting, DOF cameras, 2x2 tiled rendering + numpy bloom, foreground (console) alpha pass.
# «90 ثانية» studio — a mini stadium (Mohammad, 7 Dec 2026): turf pitch, violet tartan track,
# host podium in the centre circle, three glass booths (blue Kareem / cyan Layan / gold Omar),
# big LED scoreboard screen, perimeter LED boards, floodlight towers, dark stands.
# Identity: navy #0B1030, violet #6E3BFF, magenta #FF2D7A, ice #E8ECF5.
# blender -b -P s90_studio.py -- <check|plates|blend> [camera names...]
import bpy, bmesh, math, os, sys, json, random, time
from mathutils import Vector

OUT = os.path.join(os.path.expanduser("~"), "Videos", "AZ_BLENDER", "90s_studio_v3")
LOGO_PNG = os.path.join(os.path.expanduser("~"), "Videos", "AZ_BLENDER", "scripts", "az_logo_podium.png")
SCREEN_PNG = os.path.join(os.path.expanduser("~"), "Videos", "AZ_BLENDER", "scripts", "screen_idle.png")
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODE = ARGS[0] if ARGS else "check"
ONLY = ARGS[1:]
T0 = time.time()
def log(*a): print("[STUDIO %.1fs]" % (time.time() - T0), *a, flush=True)
random.seed(9090)

def hexc(h, a=1.0):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (c[0], c[1], c[2], a)
NAVY, VIOLET, MAGENTA, ICE = hexc("#0B1030"), hexc("#6E3BFF"), hexc("#FF2D7A"), hexc("#E8ECF5")
C_BLUE, C_CYAN, C_GOLD = hexc("#2F6BFF"), hexc("#22D3FF"), hexc("#FFB627")

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
scn = bpy.context.scene
def link(o): scn.collection.objects.link(o); return o
def sel_new(name, m=None):
    o = bpy.context.active_object; o.name = name
    if m: o.data.materials.append(m)
    return o

def mat(name, color, metal=0.0, rough=0.4, emit=None, emit_str=0.0, coat=0.0, alpha=1.0, trans=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    for k, v in (("Base Color", color), ("Metallic", metal), ("Roughness", rough), ("Coat Weight", coat),
                 ("Alpha", alpha), ("Transmission Weight", trans), ("IOR", 1.45)):
        if k in p.inputs:
            try: p.inputs[k].default_value = v
            except Exception: pass
    if emit:
        for k, v in (("Emission Color", emit), ("Emission Strength", emit_str)):
            if k in p.inputs: p.inputs[k].default_value = v
    if alpha < 1.0:
        for attr, val in (("surface_render_method", 'BLENDED'), ("blend_method", 'BLEND'), ("use_backface_culling", False)):
            try: setattr(m, attr, val)
            except Exception: pass
    return m
def emis(name, color, s):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial"); e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = color; e.inputs["Strength"].default_value = s
    nt.links.new(e.outputs[0], o.inputs["Surface"]); return m

M_CHROME = mat("St_Chrome", (0.93, 0.95, 1.0, 1), 1.0, 0.08)
M_DARKMET = mat("St_DarkMetal", (0.02, 0.025, 0.06, 1), 0.9, 0.3)
M_NAVY = mat("St_Navy", (0.008, 0.01, 0.035, 1), 0.3, 0.35, coat=0.6)
M_GLASS = mat("St_Glass", (0.85, 0.9, 1.0, 1), 0.0, 0.06, alpha=0.10, coat=0.3)
M_WHITE_LINE = emis("St_Line", (0.9, 0.92, 1.0, 1), 0.9)
M_VLED = emis("St_VioletLED", VIOLET, 9.0)
M_MLED = emis("St_MagentaLED", MAGENTA, 6.0)
M_WLED = emis("St_WhiteLED", (1, 1, 1, 1), 25.0)
M_SCREEN = emis("St_Screen", (0.01, 0.012, 0.05, 1), 1.0)   # blank: content is composited later

# turf with mowing stripes
M_TURF = bpy.data.materials.new("St_Turf"); M_TURF.use_nodes = True
nt = M_TURF.node_tree; p = nt.nodes.get("Principled BSDF")
p.inputs["Roughness"].default_value = 0.85
tc = nt.nodes.new("ShaderNodeTexCoord"); wv = nt.nodes.new("ShaderNodeTexWave")
wv.wave_type = 'BANDS'; wv.bands_direction = 'X'; wv.inputs["Scale"].default_value = 0.11
ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 140.0
mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = 'RGBA'
mx.inputs["A"].default_value = (0.005, 0.040, 0.011, 1); mx.inputs["B"].default_value = (0.012, 0.085, 0.022, 1)
st = nt.nodes.new("ShaderNodeMath"); st.operation = 'GREATER_THAN'; st.inputs[1].default_value = 0.5
mul = nt.nodes.new("ShaderNodeMix"); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs["Factor"].default_value = 0.35
nt.links.new(tc.outputs["Object"], wv.inputs["Vector"]); nt.links.new(wv.outputs["Fac"], st.inputs[0])
nt.links.new(st.outputs[0], mx.inputs["Factor"]); nt.links.new(mx.outputs["Result"], mul.inputs["A"])
nt.links.new(tc.outputs["Object"], ns.inputs["Vector"]); nt.links.new(ns.outputs["Color"], mul.inputs["B"])
nt.links.new(mul.outputs["Result"], p.inputs["Base Color"])
bmp = nt.nodes.new("ShaderNodeBump"); bmp.inputs["Strength"].default_value = 0.25
nt.links.new(ns.outputs["Fac"], bmp.inputs["Height"]); nt.links.new(bmp.outputs["Normal"], p.inputs["Normal"])

M_TARTAN = mat("St_Tartan", (0.018, 0.007, 0.08, 1), 0.0, 0.7)

def box(name, size, loc, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = sel_new(name, m); o.scale = size; return o
def cyl(name, r, d, loc, m, verts=96, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    o = sel_new(name, m)
    for pl in o.data.polygons: pl.use_smooth = True
    return o
def ring(name, R, r, loc, m, rot=(0, 0, 0), seg=128):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=10, location=loc, rotation=rot)
    o = sel_new(name, m)
    for pl in o.data.polygons: pl.use_smooth = True
    return o
def text(name, body, size, loc, m, fnt, extrude=0.02, rot=(math.radians(90), 0, 0)):
    c = bpy.data.curves.new(name, 'FONT'); c.body = body; c.size = size; c.extrude = extrude
    if fnt: c.font = fnt
    c.align_x = 'CENTER'; c.align_y = 'CENTER'
    o = link(bpy.data.objects.new(name, c)); o.data.materials.append(m); o.location = loc; o.rotation_euler = rot
    return o
def font(names):
    for f in names:
        pth = os.path.join("C:\\Windows\\Fonts", f)
        if os.path.exists(pth): return bpy.data.fonts.load(pth, check_existing=True)
F_AR = font(("tahomabd.ttf", "segoeuib.ttf")); F_LAT = font(("ariblk.ttf", "arialbd.ttf"))
def ar(word):  # pre-shaped visual-order Arabic for Blender
    return word

# ---------------- pitch + track ----------------
PW, PD = 26.0, 15.0           # turf width (x) and depth (y)
box("St_Turf", (PW, PD, 0.02), (0, 3.0, -0.01), M_TURF)
TW = 2.6                      # tartan width
for nm, sz, lc in (("TrackBack", (PW + 2 * TW, TW, 0.03), (0, 3.0 + PD / 2 + TW / 2, -0.005)),
                   ("TrackFront", (PW + 2 * TW, TW, 0.03), (0, 3.0 - PD / 2 - TW / 2, -0.005)),
                   ("TrackL", (TW, PD, 0.03), (-PW / 2 - TW / 2, 3.0, -0.005)),
                   ("TrackR", (TW, PD, 0.03), (PW / 2 + TW / 2, 3.0, -0.005))):
    box("St_" + nm, sz, lc, M_TARTAN)
for k in (1, 2):   # lane lines
    off = k * TW / 3
    for nm, sz, lc in (("LaneB%d" % k, (PW + 2 * off, 0.05, 0.035), (0, 3.0 + PD / 2 + off, 0)),
                       ("LaneF%d" % k, (PW + 2 * off, 0.05, 0.035), (0, 3.0 - PD / 2 - off, 0)),
                       ("LaneL%d" % k, (0.05, PD + 2 * off, 0.035), (-PW / 2 - off, 3.0, 0)),
                       ("LaneR%d" % k, (0.05, PD + 2 * off, 0.035), (PW / 2 + off, 3.0, 0))):
        box("St_" + nm, sz, lc, M_WHITE_LINE)
# pitch markings
LW = 0.09
box("St_Halfway", (LW, PD, 0.03), (0, 3.0, 0.005), M_WHITE_LINE)   # halfway line runs front-to-back through the podium
ring("St_CenterCircle", 3.6, LW / 2, (0, 0, 0.01), M_WHITE_LINE, seg=160).scale = (1, 1, 0.2)
for sgn in (-1, 1):   # penalty boxes at left/right ends
    x0 = sgn * PW / 2
    box("St_PBoxSide%d" % sgn, (5.5, LW, 0.03), (x0 - sgn * 2.75, 3.0 - 6.0, 0.005), M_WHITE_LINE)
    box("St_PBoxSide2%d" % sgn, (5.5, LW, 0.03), (x0 - sgn * 2.75, 3.0 + 6.0, 0.005), M_WHITE_LINE)
    box("St_PBoxFront%d" % sgn, (LW, 12.0, 0.03), (x0 - sgn * 5.5, 3.0, 0.005), M_WHITE_LINE)
box("St_Outline_B", (PW, LW, 0.03), (0, 3.0 + PD / 2, 0.005), M_WHITE_LINE)
box("St_Outline_F", (PW, LW, 0.03), (0, 3.0 - PD / 2, 0.005), M_WHITE_LINE)

# ---------------- glossy stage (reflective floor around podium and booths) ----------------
STG_C, STG_R = (0.0, 2.8), 8.9
M_STAGE = mat("St_StageGloss", (0.008, 0.009, 0.034, 1), 0.3, 0.28, coat=0.35)
cyl("St_Stage", STG_R, 0.06, (STG_C[0], STG_C[1], 0.03), M_STAGE, 192)
ring("St_StageEdgeV", STG_R, 0.035, (STG_C[0], STG_C[1], 0.06), M_VLED, seg=192)
ring("St_StageEdgeM", STG_R - 0.35, 0.012, (STG_C[0], STG_C[1], 0.061), M_MLED, seg=192)
ring("St_StageCircle", 3.6, 0.015, (0, 0, 0.061), emis("St_StageCircleGlow", (0.55, 0.45, 1.0, 1), 2.5), seg=160)

# ---------------- host podium (centre circle) ----------------
POD_H = 0.38
cyl("St_PodiumBase", 2.3, POD_H, (0, 0, POD_H / 2), M_NAVY, 128)
ring("St_PodiumLED", 2.3, 0.04, (0, 0, POD_H * 0.5), M_VLED, seg=160)
ring("St_PodiumRim", 2.32, 0.05, (0, 0, POD_H), M_CHROME, seg=160)
cyl("St_PodiumTop", 2.25, 0.02, (0, 0, POD_H + 0.005), mat("St_PodTopMat", (0.02, 0.02, 0.07, 1), 0.6, 0.12, coat=1.0), 128)
ring("St_PodiumInnerLED", 1.45, 0.025, (0, 0, POD_H + 0.02), M_MLED, seg=128)
def logo_mat(name, strength, img=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); tx = nt.nodes.new("ShaderNodeTexImage")
    tx.image = bpy.data.images.load(img or LOGO_PNG, check_existing=True); tx.interpolation = 'Cubic'
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx_ = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(tx.outputs["Color"], em.inputs["Color"]); nt.links.new(tx.outputs["Alpha"], mx_.inputs["Fac"])
    nt.links.new(tr.outputs[0], mx_.inputs[1]); nt.links.new(em.outputs[0], mx_.inputs[2]); nt.links.new(mx_.outputs[0], out.inputs["Surface"])
    for attr, val in (("surface_render_method", 'BLENDED'), ("blend_method", 'BLEND'), ("use_backface_culling", False)):
        try: setattr(m, attr, val)
        except Exception: pass
    return m
def logo_plane(name, w, loc, rot, strength, img=None, aspect=400 / 1042):
    h = w * aspect
    me_ = bpy.data.meshes.new(name); me_.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    me_.uv_layers.new(name="UVMap")
    for lp, uv in zip(me_.polygons[0].loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): me_.uv_layers[0].data[lp].uv = uv
    o_ = link(bpy.data.objects.new(name, me_)); o_.location = loc; o_.rotation_euler = rot; o_.data.materials.append(logo_mat(name + "_M", strength, img))
    if hasattr(o_, "visible_shadow"): o_.visible_shadow = False
    return o_
logo_plane("St_PodiumLogo", 2.6, (0, -0.15, POD_H + 0.045), (0, 0, 0), 1.6)

# ---------------- glass booths ----------------
BOOTHS = {"Kareem": ((-6.4, 4.4), C_BLUE, "\uFEE2\uFEF3\uFEAE\uFEDB"),      # كريم
          "Layan":  ((-3.3, 5.0), C_CYAN, "\uFEE5\uFE8E\uFEF4\uFEDF"),      # ليان
          "Omar":   ((6.3, 4.4), C_GOLD, "\uFEAE\uFEE4\uFECB")}             # عمر
BR, BH = 1.2, 2.9
BOOTH_INFO = {}
for nm, ((bx, by), col, label) in BOOTHS.items():
    led = emis("St_LED_" + nm, col, 10.0)
    cyl("St_%s_Base" % nm, BR + 0.25, 0.3, (bx, by, 0.15), M_DARKMET, 96)
    ring("St_%s_BaseLED" % nm, BR + 0.25, 0.035, (bx, by, 0.3), led)
    ring("St_%s_BaseRim" % nm, BR + 0.26, 0.04, (bx, by, 0.02), M_CHROME)
    # glass tube (open cylinder)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=BR, depth=BH, location=(bx, by, 0.3 + BH / 2), end_fill_type='NOTHING')
    g = sel_new("St_%s_Glass" % nm, M_GLASS)
    for pl in g.data.polygons: pl.use_smooth = True
    for z, r_ in ((0.32, 0.06), (0.3 + BH, 0.08)):
        ring("St_%s_Ring%.0f" % (nm, z * 10), BR, r_, (bx, by, z), M_CHROME)
    ring("St_%s_TopLED" % nm, BR - 0.06, 0.035, (bx, by, 0.3 + BH - 0.12), led)
    cyl("St_%s_Roof" % nm, BR + 0.12, 0.22, (bx, by, 0.3 + BH + 0.14), M_DARKMET, 96)
    ring("St_%s_RoofLED" % nm, BR + 0.12, 0.03, (bx, by, 0.3 + BH + 0.14), led)
    for k in range(6):   # posts
        a = math.radians(k * 60)   # v2: no post dead-centre in front of the console
        cyl("St_%s_Post%d" % (nm, k), 0.035, BH, (bx + BR * math.cos(a), by + BR * math.sin(a), 0.3 + BH / 2), M_CHROME, 16)
    # chair (behind the console)
    M_SEAT = mat("St_Seat_" + nm, (0.012, 0.012, 0.025, 1), 0.1, 0.42, coat=0.4)
    cyl("St_%s_ChairPost" % nm, 0.05, 0.45, (bx, by + 0.3, 0.3 + 0.225), M_CHROME, 16)
    box("St_%s_Seat" % nm, (0.58, 0.52, 0.11), (bx, by + 0.3, 0.3 + 0.5), M_SEAT)
    box("St_%s_Back" % nm, (0.6, 0.09, 0.78), (bx, by + 0.6, 0.3 + 0.98), M_SEAT, rot=(math.radians(-8), 0, 0))
    box("St_%s_BackPipe" % nm, (0.62, 0.02, 0.03), (bx, by + 0.56, 0.3 + 1.37), led)
    # buzzer console (front) — objects named *_Con* form the foreground pass
    C_Y = by - 0.6
    box("St_%s_Con_Body" % nm, (0.98, 0.42, 0.92), (bx, C_Y, 0.3 + 0.46), M_NAVY)
    box("St_%s_Con_Top" % nm, (1.04, 0.48, 0.045), (bx, C_Y, 0.3 + 0.94), M_CHROME)
    box("St_%s_Con_Strip" % nm, (1.0, 0.02, 0.035), (bx, C_Y - 0.215, 0.3 + 0.86), led)
    for sx_ in (-1, 1):   # glowing vertical edges in the contestant colour
        box("St_%s_Con_Edge%d" % (nm, sx_), (0.03, 0.03, 0.9), (bx + sx_ * 0.49, C_Y - 0.21, 0.3 + 0.46), led)
    box("St_%s_Con_Base" % nm, (1.02, 0.46, 0.03), (bx, C_Y, 0.3 + 0.02), led)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.15, location=(bx, C_Y, 0.3 + 0.965))
    bt = sel_new("St_%s_Con_Button" % nm, emis("St_BtnGlow_" + nm, col, 3.5)); bt.scale = (1.25, 1.25, 0.6)
    for pl in bt.data.polygons: pl.use_smooth = True
    ring("St_%s_Con_BtnRing" % nm, 0.21, 0.026, (bx, C_Y, 0.3 + 0.965), M_CHROME, seg=64)
    # big name plate on the console front
    box("St_%s_Con_Plate" % nm, (0.86, 0.03, 0.3), (bx, C_Y - 0.225, 0.3 + 0.55), M_DARKMET)
    for zz in (0.3 + 0.55 + 0.16, 0.3 + 0.55 - 0.16):
        box("St_%s_Con_PlateLine%.0f" % (nm, zz * 100), (0.86, 0.035, 0.018), (bx, C_Y - 0.235, zz), led)
    text("St_%s_Con_Name" % nm, label, 0.24, (bx, C_Y - 0.25, 0.3 + 0.55), emis("St_NameGlow_" + nm, (1, 1, 1, 1), 6.0), F_AR, 0.004)
    # coloured light inside
    ld = bpy.data.lights.new("St_%s_Inner" % nm, 'POINT'); ld.energy = 110; ld.color = col[:3]; ld.shadow_soft_size = 0.5
    lo = link(bpy.data.objects.new("St_%s_Inner" % nm, ld)); lo.location = (bx, by, 2.6)
    BOOTH_INFO[nm] = dict(center=(bx, by), radius=BR, height=BH, floor=0.3)

# ---------------- LED scoreboard screen ----------------
SX, SY, SZ0, SW_, SH_ = 1.6, 8.6, 1.1, 8.4, 4.4
box("St_ScreenBack", (SW_ + 0.5, 0.35, SH_ + 0.5), (SX, SY + 0.2, SZ0 + SH_ / 2), M_DARKMET)
scr = box("St_Screen", (SW_, 0.05, SH_), (SX, SY, SZ0 + SH_ / 2), M_SCREEN)
for nm, sz, lc in (("T", (SW_ + 0.3, 0.12, 0.1), (SX, SY - 0.05, SZ0 + SH_ + 0.12)),
                   ("B", (SW_ + 0.3, 0.12, 0.1), (SX, SY - 0.05, SZ0 - 0.12)),
                   ("L", (0.1, 0.12, SH_ + 0.3), (SX - SW_ / 2 - 0.12, SY - 0.05, SZ0 + SH_ / 2)),
                   ("R", (0.1, 0.12, SH_ + 0.3), (SX + SW_ / 2 + 0.12, SY - 0.05, SZ0 + SH_ / 2))):
    box("St_ScreenLED" + nm, sz, lc, M_VLED)
logo_plane("St_ScreenLogo", 2.2, (SX, SY - 0.12, SZ0 + SH_ + 0.7), (math.radians(90), 0, 0), 1.8)
# idle content on the big screen: the 90s logo end frame (replaced by programmed graphics in the edit)
logo_plane("St_ScreenIdle", SW_ - 0.1, (SX, SY - 0.04, SZ0 + SH_ / 2), (math.radians(90), 0, 0), 1.15, SCREEN_PNG, (SH_ - 0.1) / (SW_ - 0.1))
box("St_ScreenLogoBack", (2.5, 0.2, 1.05), (SX, SY + 0.05, SZ0 + SH_ + 0.7), M_DARKMET)
for sgn in (-1, 1):   # legs
    box("St_ScreenLeg%d" % sgn, (0.25, 0.25, SZ0), (SX + sgn * (SW_ / 2 - 0.6), SY + 0.2, SZ0 / 2), M_CHROME)

# ---------------- perimeter LED boards ----------------
BD_Y = 3.0 + PD / 2 + TW + 0.6
M_BOARD = bpy.data.materials.new("St_BoardMat"); M_BOARD.use_nodes = True
nt = M_BOARD.node_tree; nt.nodes.clear()
o_ = nt.nodes.new("ShaderNodeOutputMaterial"); e_ = nt.nodes.new("ShaderNodeEmission")
tc_ = nt.nodes.new("ShaderNodeTexCoord"); gr_ = nt.nodes.new("ShaderNodeTexWave"); gr_.inputs["Scale"].default_value = 0.6
rp_ = nt.nodes.new("ShaderNodeValToRGB"); rp_.color_ramp.elements[0].color = (0.06, 0.02, 0.4, 1); rp_.color_ramp.elements[1].color = (0.6, 0.04, 0.22, 1)
nt.links.new(tc_.outputs["Object"], gr_.inputs["Vector"]); nt.links.new(gr_.outputs["Fac"], rp_.inputs["Fac"])
nt.links.new(rp_.outputs["Color"], e_.inputs["Color"]); e_.inputs["Strength"].default_value = 1.3
nt.links.new(e_.outputs[0], o_.inputs["Surface"])
box("St_BoardsBack", (PW + 2 * TW + 4, 0.15, 0.6), (0, BD_Y, 0.3), M_BOARD)
for sgn in (-1, 1):
    b = box("St_BoardsSide%d" % sgn, (0.15, PD + 2 * TW, 0.6), (sgn * (PW / 2 + TW + 0.6), 3.0, 0.3), M_BOARD)
M_BTXT = emis("St_BoardText", ICE, 3.5)
WORD_90 = "\uFE94\uFEF4\uFEE7\uFE8E\uFE9B 90"     # «90 ثانية» visual order
for i, x in enumerate((-11, 0, 11)):
    body = WORD_90 if i == 1 else "AZ SPORT"
    text("St_BoardTxt%d" % i, body, 0.34, (x, BD_Y - 0.09, 0.3), M_BTXT, F_AR if i == 1 else F_LAT, 0.01)

# ---------------- stands (dark tiers with tiny crowd lights) ----------------
M_STAND = mat("St_Stand", (0.006, 0.007, 0.02, 1), 0.0, 0.7)
M_DOTS_W = emis("St_PhoneCoreWarm", (1.0, 0.93, 0.82, 1), 40.0)
M_DOTS_C = emis("St_PhoneCoreCool", (0.85, 0.9, 1.0, 1), 40.0)
def halo_mat(name, color, strength):
    # soft round glow (fake lens bloom) on a UV quad: brightness falls off from the centre, transparent edges
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Location"].default_value = (-1, -1, 0); mp.inputs["Scale"].default_value = (2, 2, 1)
    gr = nt.nodes.new("ShaderNodeTexGradient"); gr.gradient_type = 'SPHERICAL'
    pw = nt.nodes.new("ShaderNodeMath"); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.6
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = color; em.inputs["Strength"].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); ad = nt.nodes.new("ShaderNodeAddShader"); mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], gr.inputs["Vector"])
    nt.links.new(gr.outputs["Fac"], pw.inputs[0]); nt.links.new(pw.outputs[0], mx.inputs["Fac"])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1])
    nt.links.new(ad.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs["Surface"])
    for attr, val in (("surface_render_method", 'BLENDED'), ("blend_method", 'BLEND'), ("use_backface_culling", False)):
        try: setattr(m, attr, val)
        except Exception: pass
    return m
M_HALO = halo_mat("St_PhoneHalo", (0.92, 0.9, 1.0, 1), 1.8)
def phone_lights(name, y, z0, n):
    # round cores (12-gon discs) + soft halo quads -> reads as phone flashlights / small spotlights, not squares
    core = bmesh.new(); halo = bmesh.new(); uvl = halo.loops.layers.uv.new()
    for k in range(n):
        cx, cz = random.uniform(-21, 21), z0 + random.uniform(-0.12, 0.32)
        r_ = random.uniform(0.012, 0.03) * (2.2 if random.random() < 0.08 else 1.0)
        ring_ = [core.verts.new((cx + r_ * math.cos(a), y, cz + r_ * math.sin(a))) for a in [i * math.tau / 12 for i in range(12)]]
        core.faces.new(ring_)
        h = r_ * random.uniform(5.5, 8.0)
        vs = [halo.verts.new((cx + dx * h, y - 0.01, cz + dz * h)) for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = halo.faces.new(vs)
        for lp, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lp[uvl].uv = uv
    for bmx, nm, m in ((core, name + "_Core", None), (halo, name + "_Halo", M_HALO)):
        me_ = bpy.data.meshes.new(nm); bmx.to_mesh(me_); bmx.free()
        o_ = link(bpy.data.objects.new(nm, me_))
        if m: o_.data.materials.append(m)
        else:
            o_.data.materials.append(M_DOTS_W); o_.data.materials.append(M_DOTS_C)
            for pl in o_.data.polygons: pl.material_index = random.randint(0, 1)
        if hasattr(o_, "visible_shadow"): o_.visible_shadow = False
for t in range(7):
    y = BD_Y + 1.2 + t * 1.1; z = 0.4 + t * 0.75
    box("St_Tier%d" % t, (PW + 2 * TW + 10, 1.1, 0.75 + t * 0.75 * 0 + z * 2), (0, y, z / 2 + 0.2), M_STAND)
    phone_lights("St_Crowd%d" % t, y - 0.57, z + 0.42, 70)
    box("St_TierLED%d" % t, (PW + 2 * TW + 10, 0.04, 0.035), (0, y - 0.56, z + 0.2), M_VLED if t % 2 == 0 else M_MLED)

# ---------------- floodlight towers ----------------
for sgn in (-1, 1):
    tx, ty = sgn * 17.5, BD_Y + 3.0
    cyl("St_Tower%d" % sgn, 0.18, 12, (tx, ty, 6), M_DARKMET, 24)
    box("St_TowerHead%d" % sgn, (2.6, 0.3, 1.4), (tx, ty, 12.4), M_DARKMET, rot=(math.radians(-25), 0, 0))
    for i in range(3):
        for j in range(2):
            box("St_Flood%d_%d_%d" % (sgn, i, j), (0.7, 0.05, 0.5), (tx - 0.85 + i * 0.85, ty - 0.2, 12.05 + j * 0.62), M_WLED, rot=(math.radians(-25), 0, 0))
    ld = bpy.data.lights.new("St_FloodLight%d" % sgn, 'SPOT'); ld.energy = 25000; ld.color = (0.92, 0.94, 1.0)
    ld.spot_size = math.radians(55); ld.spot_blend = 0.5; ld.shadow_soft_size = 1.0
    lo = link(bpy.data.objects.new("St_FloodLight%d" % sgn, ld)); lo.location = (tx, ty - 0.6, 12.0)
    d = Vector((sgn * -6, 1, 0)) - lo.location; lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

# ---------------- backdrop + world ----------------
me = bpy.data.meshes.new("St_Sky"); me.from_pydata([(-80, 0, -5), (80, 0, -5), (80, 0, 60), (-80, 0, 60)], [], [(0, 1, 2, 3)])
sky = link(bpy.data.objects.new("St_Sky", me)); sky.location = (0, 30, 0)
msky = bpy.data.materials.new("St_SkyMat"); msky.use_nodes = True
nt = msky.node_tree; nt.nodes.clear()
o_ = nt.nodes.new("ShaderNodeOutputMaterial"); e_ = nt.nodes.new("ShaderNodeEmission")
tc_ = nt.nodes.new("ShaderNodeTexCoord"); sp_ = nt.nodes.new("ShaderNodeSeparateXYZ")
mr_ = nt.nodes.new("ShaderNodeMapRange"); mr_.inputs["From Min"].default_value = -5; mr_.inputs["From Max"].default_value = 30
rp_ = nt.nodes.new("ShaderNodeValToRGB"); rp_.color_ramp.elements[0].color = (0.03, 0.012, 0.16, 1); rp_.color_ramp.elements[1].color = (0.001, 0.001, 0.006, 1)
nt.links.new(tc_.outputs["Object"], sp_.inputs[0]); nt.links.new(sp_.outputs["Z"], mr_.inputs["Value"])
nt.links.new(mr_.outputs["Result"], rp_.inputs["Fac"]); nt.links.new(rp_.outputs["Color"], e_.inputs["Color"])
e_.inputs["Strength"].default_value = 1.0; nt.links.new(e_.outputs[0], o_.inputs["Surface"]); sky.data.materials.append(msky)

w = scn.world or bpy.data.worlds.new("World"); scn.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.004, 0.004, 0.015, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.45

# ---------------- key lights ----------------
def area(name, loc, target, power, color, size):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = power; ld.color = color[:3]; ld.size = size
    ld.specular_factor = 0.0   # big soft panels must not show as white rectangles in the glossy stage
    o = link(bpy.data.objects.new(name, ld)); o.location = loc
    d = Vector(target) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o
area("St_Key", (-3, -9, 8), (0, 2, 0.5), 1100, (1, 0.97, 0.95, 1), 6)
area("St_Fill", (6, -8, 4), (0, 2, 0.5), 350, (0.8, 0.85, 1.0, 1), 6)
area("St_RimV", (-10, 9, 5), (0, 2, 0.5), 3300, (0.45, 0.25, 1.0, 1), 5)
area("St_RimM", (10, 9, 5), (0, 2, 0.5), 2900, (1.0, 0.25, 0.55, 1), 5)


# pools of light on podium and booths + fake beams (no volumetrics on this GPU)
def spot(name, loc, target, power, color, deg=24, blend=0.5):
    ld = bpy.data.lights.new(name, 'SPOT'); ld.energy = power; ld.color = color[:3]
    ld.spot_size = math.radians(deg); ld.spot_blend = blend; ld.shadow_soft_size = 0.3
    o = link(bpy.data.objects.new(name, ld)); o.location = loc
    d = Vector(target) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o
spot("St_PodSpot", (0, -2.5, 11), (0, 0, 0), 20000, (1, 0.97, 1.0, 1), 22)
for nm, inf in BOOTH_INFO.items():
    bx, by = inf["center"]
    spot("St_Spot_" + nm, (bx * 0.8, by - 3.0, 10.5), (bx, by, 0.3), 12000, (0.9, 0.9, 1.0, 1), 16)
def beam_mat(name, color):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = color; em.inputs["Strength"].default_value = 1.2
    tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    pw = nt.nodes.new("ShaderNodeMath"); pw.operation = 'POWER'; pw.inputs[1].default_value = 3.0
    tc = nt.nodes.new("ShaderNodeTexCoord"); sp_ = nt.nodes.new("ShaderNodeSeparateXYZ")
    rp = nt.nodes.new("ShaderNodeValToRGB"); e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0, 0, 0, 1); e[1].position = 1.0; e[1].color = (0, 0, 0, 1)
    m1 = e.new(0.3); m1.color = (0.22, 0.22, 0.22, 1); m2 = e.new(0.85); m2.color = (0.4, 0.4, 0.4, 1)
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
MB = beam_mat("St_Beam", (0.75, 0.7, 1.0, 1))
def beam(name, top, bottom, rb):
    top, bottom = Vector(top), Vector(bottom); d = top - bottom
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=rb, radius2=0.1, depth=d.length, location=(bottom + top) / 2)
    o = sel_new(name, MB); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    for pl in o.data.polygons: pl.use_smooth = True
    if hasattr(o, "visible_shadow"): o.visible_shadow = False
beam("St_BeamPod", (0, -2.5, 11), (0, 0, 0.4), 2.3)
for nm, inf in BOOTH_INFO.items():
    bx, by = inf["center"]; beam("St_Beam_" + nm, (bx * 0.8, by - 3.0, 10.5), (bx, by, 0.3), 1.5)

# ---------------- cameras ----------------
CAMS = {}
def camera(name, loc, target, lens, fstop=None):
    cd = bpy.data.cameras.new(name); cd.lens = lens
    if fstop:
        cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.focus_distance = (Vector(target) - Vector(loc)).length
    o = link(bpy.data.objects.new(name, cd)); o.location = loc
    d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    CAMS[name] = o; return o
camera("Cam_Wide", (0, -13.0, 4.4), (0, 3.6, 1.5), 26)
camera("Cam_Host", (0.9, -8.8, 2.5), (0, 0.6, 1.35), 32, 4.0)
camera("Cam_HostClose", (0.5, -6.2, 1.75), (0, 0.2, 1.3), 40, 2.8)   # medium shot of Rashid on the podium
for nm, inf in BOOTH_INFO.items():
    bx, by = inf["center"]
    camera("Cam_" + nm, (bx * 0.85, by - 6.2, 2.05), (bx, by, 1.6), 40, 2.8)
camera("Cam_Screen", (SX, SY - 9.5, SZ0 + SH_ / 2 + 0.4), (SX, SY, SZ0 + SH_ / 2 + 0.5), 28)   # v2: frame + logo above in shot

# ---------------- render settings ----------------
r = scn.render
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try: r.engine = eng; break
    except Exception: pass
ee = scn.eevee
for k, v in (("taa_render_samples", 32), ("use_raytracing", True), ("use_shadows", True)):
    try: setattr(ee, k, v)
    except Exception: pass
try:
    for k, v in (("resolution_scale", '1'), ("use_denoise", True)):
        setattr(ee.ray_tracing_options, k, v)
except Exception: pass
try: scn.view_settings.view_transform = 'AgX'; scn.view_settings.look = 'AgX - Punchy'
except Exception: pass
r.resolution_x, r.resolution_y = 1920, 1080; r.fps = 30
if False:
    ng = bpy.data.node_groups.new("St_Comp", "CompositorNodeTree")
    ng.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
    scn.compositing_node_group = ng
    rl = ng.nodes.new("CompositorNodeRLayers"); go = ng.nodes.new("NodeGroupOutput"); gl = ng.nodes.new("CompositorNodeGlare")
    for k, v in (("Type", "Bloom"), ("Quality", "High"), ("Threshold", 0.9), ("Strength", 0.45), ("Size", 0.6)):
        if k in gl.inputs:
            try: gl.inputs[k].default_value = v
            except Exception: pass
    ng.links.new(rl.outputs["Image"], gl.inputs["Image"]); ng.links.new(gl.outputs[0], go.inputs[0])


# screen corners in each camera (for compositing the programmed screen content later)
from bpy_extras.object_utils import world_to_camera_view
bpy.context.view_layer.update()
def screen_px(cam):
    pts = []
    for dx, dz in ((-1, 1), (1, 1), (1, -1), (-1, -1)):
        co = Vector((SX + dx * SW_ / 2, SY - 0.03, SZ0 + SH_ / 2 + dz * SH_ / 2))
        v = world_to_camera_view(scn, cam, co); pts.append((round(v.x * 1920, 1), round((1 - v.y) * 1080, 1)))
    return pts
meta = {"screen_corners_px": {n: screen_px(c) for n, c in CAMS.items()}, "booths": BOOTH_INFO,
        "podium": {"center": (0, 0), "radius": 2.3, "height": POD_H}}
with open(os.path.join(OUT, "studio_meta.json"), "w") as f: json.dump(meta, f, indent=1)
log("scene built")

import numpy as np
def bloom(a, thr=0.72, strength=0.38):
    rgb = a[..., :3]; br = np.clip(rgb - thr, 0, None)
    def blur(x, r):
        for _ in range(3):
            c = np.cumsum(np.pad(x, ((r + 1, r), (0, 0), (0, 0)), mode='edge'), axis=0); x = (c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)
            c = np.cumsum(np.pad(x, ((0, 0), (r + 1, r), (0, 0)), mode='edge'), axis=1); x = (c[:, 2 * r + 1:] - c[:, :-2 * r - 1]) / (2 * r + 1)
        return x
    h = a.shape[0]; g = blur(br, max(2, h // 180)) * 0.6 + blur(br, max(4, h // 60)) * 0.4
    a[..., :3] = 1 - (1 - rgb) * (1 - np.clip(g * strength * 2.2, 0, 1)); return a
def render_tiled(path, fg=False):
    W = r.resolution_x * r.resolution_percentage // 100; H = r.resolution_y * r.resolution_percentage // 100
    acc = None; r.use_border = True; r.use_crop_to_border = False
    for (x0, x1, y0, y1) in ((0, .5, 0, .5), (.5, 1, 0, .5), (0, .5, .5, 1), (.5, 1, .5, 1)):
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, y0, y1
        tp = path[:-4] + "_tile.png"; r.filepath = tp
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(tp); px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im)
        px = px.reshape(H, W, 4)
        ya, yb, xa, xb = int(y0 * H), int(y1 * H), int(x0 * W), int(x1 * W)
        if acc is None: acc = np.zeros_like(px)
        acc[ya:yb, xa:xb] = px[ya:yb, xa:xb]
        os.remove(tp); log("tile", x0, y0)
    r.use_border = False
    if not fg: acc = bloom(acc); acc[..., 3] = 1.0
    out = bpy.data.images.new("st_out", W, H, alpha=True); out.pixels.foreach_set(acc.ravel())
    out.filepath_raw = path; out.file_format = 'PNG'; out.save(); bpy.data.images.remove(out); log("saved", path)

if MODE == "blend":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "90s_studio_v3.blend")); log("saved blend")
else:
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    r.resolution_percentage = 50 if MODE == "check" else 100
    names = ONLY or (["Cam_Wide"] if MODE == "check" else list(CAMS))
    if MODE == "nocon":   # booth plates without the 3D console (Grok contestant shots bring their own desk)
        for o in scn.objects:
            if "_Con_" in o.name: o.hide_render = True
        names = ONLY or [n for n in CAMS if n[4:] in BOOTH_INFO]
    if MODE == "fg":   # console foreground with alpha, for sandwiching the contestant between booth and console
        r.film_transparent = True
        keep = lambda o: ("_Con_" in o.name) or o.type in ('LIGHT', 'CAMERA')
        for o in scn.objects: o.hide_render = not keep(o)
        names = ONLY or [n for n in CAMS if n[4:] in BOOTH_INFO]
    for n in names:
        scn.camera = CAMS[n]
        pre = {"check": "check_", "fg": "fg_", "nocon": "plate_nocon_"}.get(MODE, "plate_")
        render_tiled(os.path.join(OUT, pre + n + ".png"), fg=(MODE == "fg"))
log("done")

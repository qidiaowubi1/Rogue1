"""
《霓虹尖塔：过载协议》Blender 4.0 程序化 3D 美术资产生成管线
运行方式：
  blender -b --python blender/generate_assets.py
  blender -b --python blender/generate_assets.py -- --only enemy_boss bg_arena
"""

import math
import os
import pathlib
import sys
import time

import bpy
from mathutils import Euler, Vector

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "3d"
BLEND_OUT = ROOT / "blender" / "neon_spire_boss.blend"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_bsdf_input(bsdf, name, value):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = value


def make_pbr_mat(name, color, metallic=0.85, roughness=0.28, coat=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf, "Base Color", (*color, 1.0))
    set_bsdf_input(bsdf, "Metallic", metallic)
    set_bsdf_input(bsdf, "Roughness", roughness)
    set_bsdf_input(bsdf, "Coat Weight", coat)
    set_bsdf_input(bsdf, "Alpha", alpha)
    return mat


def make_emissive_mat(name, color, strength=8.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf, "Base Color", (*color, 1.0))
    set_bsdf_input(bsdf, "Emission Color", (*color, 1.0))
    set_bsdf_input(bsdf, "Emission Strength", strength)
    set_bsdf_input(bsdf, "Roughness", 0.15)
    return mat


def make_glass_mat(name, color, roughness=0.08, emission_strength=1.5):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf, "Base Color", (*color, 1.0))
    set_bsdf_input(bsdf, "Metallic", 0.15)
    set_bsdf_input(bsdf, "Roughness", roughness)
    set_bsdf_input(bsdf, "Transmission Weight", 0.72)
    set_bsdf_input(bsdf, "IOR", 1.45)
    set_bsdf_input(bsdf, "Emission Color", (*color, 1.0))
    set_bsdf_input(bsdf, "Emission Strength", emission_strength)
    return mat


def palette():
    return {
        "dark_armor": make_pbr_mat("DarkArmor", (0.04, 0.055, 0.09), metallic=0.88, roughness=0.26, coat=0.35),
        "gunmetal": make_pbr_mat("Gunmetal", (0.12, 0.15, 0.21), metallic=0.92, roughness=0.22, coat=0.2),
        "chrome": make_pbr_mat("Chrome", (0.48, 0.56, 0.68), metallic=0.98, roughness=0.14),
        "crimson_armor": make_pbr_mat("CrimsonArmor", (0.18, 0.03, 0.06), metallic=0.82, roughness=0.28, coat=0.4),
        "violet_armor": make_pbr_mat("VioletArmor", (0.09, 0.04, 0.16), metallic=0.86, roughness=0.25, coat=0.35),
        "gold_armor": make_pbr_mat("GoldArmor", (0.62, 0.42, 0.10), metallic=0.94, roughness=0.22, coat=0.3),
        "ice_armor": make_pbr_mat("IceArmor", (0.04, 0.12, 0.24), metallic=0.78, roughness=0.18, coat=0.5),
        "neon_cyan": make_emissive_mat("NeonCyan", (0.0, 0.88, 1.0), strength=4.2),
        "neon_magenta": make_emissive_mat("NeonMagenta", (1.0, 0.06, 0.42), strength=4.6),
        "neon_amber": make_emissive_mat("NeonAmber", (1.0, 0.52, 0.02), strength=4.4),
        "neon_purple": make_emissive_mat("NeonPurple", (0.58, 0.12, 1.0), strength=4.6),
        "neon_red": make_emissive_mat("NeonRed", (1.0, 0.08, 0.12), strength=4.6),
        "neon_white": make_emissive_mat("NeonWhite", (0.85, 0.96, 1.0), strength=6.0),
        "holo_cyan": make_glass_mat("HoloCyan", (0.02, 0.78, 1.0), roughness=0.06, emission_strength=1.4),
        "holo_magenta": make_glass_mat("HoloMagenta", (1.0, 0.08, 0.48), roughness=0.08, emission_strength=1.5),
    }


def apply_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_bevel(obj, width=0.03, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments


def shade_smooth(obj):
    if obj.type == "MESH":
        for poly in obj.data.polygons:
            poly.use_smooth = True


def add_box(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    apply_mat(obj, mat)
    return obj


def add_cyl(name, loc, radius, depth, mat, verts=24, rot=(0, 0, 0), bevel=0.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    shade_smooth(obj)
    apply_mat(obj, mat)
    return obj


def add_sphere(name, loc, radius, mat, segs=32, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=segs // 2, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    shade_smooth(obj)
    apply_mat(obj, mat)
    return obj


def add_ico(name, loc, radius, mat, subdiv=1, scale=(1, 1, 1), rot=(0, 0, 0), smooth=False):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if smooth:
        shade_smooth(obj)
    apply_mat(obj, mat)
    return obj


def add_cone(name, loc, r1, r2, depth, mat, verts=6, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    apply_mat(obj, mat)
    return obj


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), major_segs=48, minor_segs=14):
    bpy.ops.mesh.primitive_torus_add(
        location=loc,
        rotation=rot,
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=major_segs,
        minor_segments=minor_segs,
    )
    obj = bpy.context.active_object
    obj.name = name
    shade_smooth(obj)
    apply_mat(obj, mat)
    return obj


def setup_render(width=512, height=512, samples=32, transparent=True, glare=False):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.transparent_max_bounces = 4

    # Ubuntu apt 版 Blender 未内置 OIDN，关闭降噪并提高自适应采样保持干净锐利
    scene.cycles.use_denoising = False
    scene.cycles.sample_clamp_indirect = 4.0

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.image_settings.compression = 85

    # 色彩管理：Blender 4.0 AgX 让霓虹发光高光极自然
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.15

    # 世界环境光（深蓝暗调，衬托高对比金属反光）
    world = bpy.data.worlds.new("CyberWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.015, 0.025, 0.055, 1.0)
        bg.inputs["Strength"].default_value = 0.65

    if glare:
        scene.use_nodes = True
        nt = scene.node_tree
        nt.nodes.clear()
        rl = nt.nodes.new("CompositorNodeRLayers")
        gl = nt.nodes.new("CompositorNodeGlare")
        gl.glare_type = "FOG_GLOW"
        gl.quality = "MEDIUM"
        gl.threshold = 1.15
        gl.size = 7
        gl.mix = 0.0
        comp = nt.nodes.new("CompositorNodeComposite")
        nt.links.new(rl.outputs["Image"], gl.inputs["Image"])
        nt.links.new(gl.outputs["Image"], comp.inputs["Image"])


def add_area_light(name, loc, target, energy, color, size=2.5):
    data = bpy.data.lights.new(name=name, type="AREA")
    data.energy = energy
    data.color = color
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def setup_studio_lights(rim_left=(0.0, 0.85, 1.0), rim_right=(1.0, 0.15, 0.55)):
    # 三点赛博棚拍布光：顶部冷白主光 + 左侧青色轮廓光 + 右侧品红轮廓光 + 底部弱补光
    add_area_light("KeyTop", (1.6, -3.5, 4.2), (0, 0, 0.3), energy=150, color=(0.82, 0.92, 1.0), size=3.2)
    add_area_light("RimLeft", (-3.8, -1.2, 1.8), (0, 0, 0.2), energy=220, color=rim_left, size=2.6)
    add_area_light("RimRight", (3.8, 0.4, 1.6), (0, 0, 0.2), energy=210, color=rim_right, size=2.6)
    add_area_light("FillFront", (0.0, -4.4, -1.2), (0, 0, 0.2), energy=55, color=(0.45, 0.62, 0.95), size=3.8)


def setup_camera(loc, target=(0, 0, 0.2), lens=50):
    cam_data = bpy.data.cameras.new("MainCam")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("MainCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(loc)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam_obj
    return cam_obj


# =====================================================================
# 1. 玩家特工 K-09「幽灵骇客」
# =====================================================================
def build_hero_k09():
    clear_scene()
    m = palette()
    setup_render(512, 512, samples=36, transparent=True)
    setup_studio_lights(rim_left=(0.0, 0.95, 1.0), rim_right=(1.0, 0.12, 0.52))

    # 悬浮全息底座与光环
    add_cyl("BaseHex", (0, 0, -1.18), 0.96, 0.12, m["dark_armor"], verts=6, bevel=0.02)
    add_torus("BaseRing", (0, 0, -1.11), 0.99, 0.028, m["neon_cyan"])
    add_torus("HaloBack", (0, 0.48, 0.52), 1.12, 0.032, m["neon_cyan"], rot=(math.radians(78), 0, math.radians(-8)))

    # 流线胸甲与能量反应堆
    add_cyl("TorsoCore", (0, 0.04, -0.52), 0.64, 0.96, m["dark_armor"], verts=8, bevel=0.06)
    add_box("ChestPlate", (0, -0.34, -0.44), (0.82, 0.24, 0.62), m["gunmetal"], rot=(math.radians(12), 0, 0), bevel=0.05)
    add_cyl("ChestReactor", (0, -0.48, -0.45), 0.15, 0.08, m["neon_magenta"], verts=6, rot=(math.radians(90), 0, 0), bevel=0.01)
    add_torus("ReactorRing", (0, -0.46, -0.45), 0.21, 0.03, m["chrome"], rot=(math.radians(90), 0, 0))

    # 高领战术护颈
    add_cyl("Collar", (0, 0.02, 0.04), 0.44, 0.30, m["gunmetal"], verts=8, bevel=0.03)
    add_torus("CollarTrim", (0, 0.02, 0.17), 0.46, 0.025, m["neon_cyan"])

    # 左右流线斜切装甲肩翼
    for side in (-1, 1):
        add_cone(
            f"Pauldron_{side}",
            (side * 0.84, 0.02, -0.22),
            0.44,
            0.22,
            0.78,
            m["dark_armor"],
            verts=6,
            rot=(0, side * math.radians(62), side * math.radians(14)),
        )
        add_box(
            f"PauldronTrim_{side}",
            (side * 0.88, -0.26, -0.18),
            (0.42, 0.08, 0.07),
            m["neon_cyan"],
            rot=(0, side * math.radians(24), side * math.radians(12)),
            bevel=0.01,
        )

    # 锐利战术头盔（无眼镜感：一体化曲面暗金面罩 + 凌厉 V 型青色光缝）
    add_sphere("HelmetCranium", (0, 0.04, 0.68), 0.54, m["dark_armor"], segs=36, scale=(0.90, 1.12, 1.02))
    add_box("HelmetBrow", (0, -0.34, 0.84), (0.76, 0.46, 0.22), m["gunmetal"], rot=(math.radians(22), 0, 0), bevel=0.05)
    add_box("HelmetCrest", (0, 0.08, 1.14), (0.14, 0.80, 0.22), m["chrome"], rot=(math.radians(-14), 0, 0), bevel=0.03)
    add_cone("MaskChin", (0, -0.34, 0.40), 0.38, 0.18, 0.38, m["dark_armor"], verts=6, rot=(math.radians(164), 0, 0))

    # 凌厉一体式发光 V 型战术后掠护目缝
    for side in (-1, 1):
        add_box(
            f"VisorBlade_{side}",
            (side * 0.18, -0.52, 0.66),
            (0.40, 0.12, 0.095),
            m["neon_cyan"],
            rot=(math.radians(6), side * math.radians(-12), side * math.radians(24)),
            bevel=0.015,
        )
    add_box("VisorCoreDot", (0, -0.56, 0.63), (0.10, 0.08, 0.08), m["neon_magenta"], bevel=0.01)

    # 双侧后掠战术天线
    for side in (-1, 1):
        add_cyl(f"EarPod_{side}", (side * 0.48, 0.04, 0.66), 0.15, 0.14, m["chrome"], verts=8, rot=(0, math.radians(90), 0))
        add_box(
            f"Antenna_{side}",
            (side * 0.54, 0.26, 1.05),
            (0.05, 0.08, 0.72),
            m["chrome"],
            rot=(math.radians(-28), side * math.radians(10), 0),
            bevel=0.01,
        )
        add_box(
            f"AntennaTip_{side}",
            (side * 0.58, 0.42, 1.37),
            (0.06, 0.06, 0.14),
            m["neon_cyan"],
            rot=(math.radians(-28), side * math.radians(10), 0),
            bevel=0.01,
        )

    setup_camera((1.55, -5.05, 0.58), target=(0, 0, 0.08), lens=52)
    return OUT_DIR / "hero_k09.png"


# =====================================================================
# 2. 哨兵无人机 (enemy_drone)
# =====================================================================
def build_enemy_drone():
    clear_scene()
    m = palette()
    setup_render(448, 448, samples=32, transparent=True)
    setup_studio_lights(rim_left=(0.0, 0.9, 1.0), rim_right=(1.0, 0.15, 0.45))

    # 主装甲八面体机身
    add_ico("DroneCore", (0, 0, 0.1), 0.82, m["dark_armor"], subdiv=1, scale=(1.12, 0.95, 0.88))
    add_torus("GyroOuter", (0, 0, 0.1), 1.24, 0.075, m["gunmetal"], rot=(math.radians(72), math.radians(16), 0))
    add_torus("GyroNeon", (0, 0, 0.1), 1.24, 0.026, m["neon_cyan"], rot=(math.radians(72), math.radians(16), 0))

    # 中心光学红瞳镜头
    add_cyl("LensHousing", (0, -0.68, 0.1), 0.42, 0.34, m["chrome"], verts=16, rot=(math.radians(90), 0, 0), bevel=0.03)
    add_sphere("LensEye", (0, -0.82, 0.1), 0.28, m["neon_magenta"], segs=32)
    add_sphere("LensPupil", (0, -1.03, 0.1), 0.10, m["neon_white"], segs=24)

    # 两侧悬停翼舱与激光枪管
    for side in (-1, 1):
        add_box(f"WingArm_{side}", (side * 1.05, 0.05, 0.16), (0.68, 0.24, 0.14), m["gunmetal"], rot=(0, side * math.radians(-14), 0), bevel=0.02)
        add_box(f"WingPod_{side}", (side * 1.42, 0.02, 0.06), (0.34, 0.76, 0.56), m["dark_armor"], rot=(0, side * math.radians(12), 0), bevel=0.05)
        add_box(f"WingGlow_{side}", (side * 1.44, -0.34, 0.06), (0.16, 0.08, 0.36), m["neon_cyan"], bevel=0.01)
        add_cyl(f"LaserBarrel_{side}", (side * 0.48, -0.58, -0.58), 0.08, 0.72, m["chrome"], verts=12, rot=(math.radians(90), 0, 0))
        add_cyl(f"LaserTip_{side}", (side * 0.48, -0.94, -0.58), 0.06, 0.08, m["neon_magenta"], verts=12, rot=(math.radians(90), 0, 0))

    # 底部推进光环
    add_torus("ThrusterGlow", (0, 0, -0.78), 0.38, 0.05, m["neon_cyan"])

    setup_camera((-1.45, -4.35, 0.75), target=(0, 0, 0.05), lens=50)
    return OUT_DIR / "enemy_drone.png"


# =====================================================================
# 3. EMP 干扰者 (enemy_stalker)
# =====================================================================
def build_enemy_stalker():
    clear_scene()
    m = palette()
    setup_render(448, 448, samples=32, transparent=True)
    setup_studio_lights(rim_left=(0.65, 0.2, 1.0), rim_right=(0.0, 0.9, 1.0))

    # 尖锐暗紫隐身梭形核心
    add_cone("HullTop", (0, 0, 0.65), 0.76, 0.06, 1.35, m["violet_armor"], verts=6)
    add_cone("HullBot", (0, 0, -0.65), 0.76, 0.06, 1.35, m["dark_armor"], verts=6, rot=(math.radians(180), 0, 0))
    add_sphere("EmpCore", (0, 0, 0.0), 0.44, m["neon_purple"], segs=32)

    # 三层交叉特斯拉电磁环
    add_torus("Coil1", (0, 0, 0.0), 1.05, 0.055, m["neon_purple"], rot=(math.radians(35), math.radians(25), 0))
    add_torus("Coil2", (0, 0, 0.0), 1.26, 0.045, m["neon_cyan"], rot=(math.radians(-42), math.radians(55), 0))
    add_torus("Coil3", (0, 0, 0.0), 0.88, 0.05, m["chrome"], rot=(math.radians(82), math.radians(-18), 0))

    # 双侧锐利隐身刀翼
    for side in (-1, 1):
        add_box(
            f"StealthWing_{side}",
            (side * 1.15, 0.15, 0.12),
            (0.95, 0.12, 1.35),
            m["violet_armor"],
            rot=(math.radians(12), side * math.radians(32), side * math.radians(-22)),
            bevel=0.03,
        )
        add_box(
            f"WingEdge_{side}",
            (side * 1.32, -0.02, 0.18),
            (0.08, 0.08, 1.12),
            m["neon_cyan"],
            rot=(math.radians(12), side * math.radians(32), side * math.radians(-22)),
            bevel=0.01,
        )

    # 双复眼传感器
    for side in (-1, 1):
        add_box(f"Eye_{side}", (side * 0.24, -0.58, 0.18), (0.24, 0.12, 0.10), m["neon_cyan"], rot=(0, 0, side * math.radians(22)), bevel=0.01)

    setup_camera((-1.3, -4.5, 0.6), target=(0, 0, 0.02), lens=50)
    return OUT_DIR / "enemy_stalker.png"


# =====================================================================
# 4. 义体狂徒 (enemy_bruiser)
# =====================================================================
def build_enemy_bruiser():
    clear_scene()
    m = palette()
    setup_render(448, 448, samples=32, transparent=True)
    setup_studio_lights(rim_left=(1.0, 0.25, 0.15), rim_right=(1.0, 0.65, 0.05))

    # 重型暗红躯干
    add_box("HeavyTorso", (0, 0.1, -0.2), (1.42, 0.96, 1.32), m["crimson_armor"], bevel=0.09)
    add_box("FurnaceCore", (0, -0.42, -0.18), (0.68, 0.22, 0.52), m["neon_amber"], bevel=0.04)
    for z in (-0.32, -0.18, -0.04):
        add_box(f"Grill_{z}", (0, -0.54, z), (0.76, 0.08, 0.06), m["dark_armor"], bevel=0.01)

    # 装甲重盔 + 猩红怒视目镜
    add_box("BunkerHead", (0, -0.08, 0.72), (0.86, 0.78, 0.68), m["dark_armor"], bevel=0.08)
    add_box("BrowPlate", (0, -0.44, 0.88), (0.92, 0.24, 0.22), m["crimson_armor"], rot=(math.radians(14), 0, 0), bevel=0.04)
    add_box("RageVisor", (0, -0.48, 0.68), (0.72, 0.14, 0.14), m["neon_red"], bevel=0.02)

    # 巨型斜角肩甲 + 液压重拳
    for side in (-1, 1):
        add_box(
            f"BigShoulder_{side}",
            (side * 1.15, 0.06, 0.34),
            (0.84, 0.96, 0.86),
            m["crimson_armor"],
            rot=(0, side * math.radians(18), 0),
            bevel=0.08,
        )
        add_box(
            f"ShoulderStripe_{side}",
            (side * 1.24, -0.42, 0.42),
            (0.46, 0.08, 0.12),
            m["neon_amber"],
            rot=(0, side * math.radians(18), 0),
            bevel=0.01,
        )
        add_cyl(f"Piston_{side}", (side * 0.78, -0.34, 0.72), 0.11, 0.65, m["chrome"], verts=14, rot=(math.radians(-20), side * math.radians(16), 0))
        add_box(
            f"PowerFist_{side}",
            (side * 0.96, -0.66, -0.68),
            (0.68, 0.74, 0.64),
            m["gunmetal"],
            rot=(math.radians(-14), 0, side * math.radians(-18)),
            bevel=0.07,
        )
        add_box(
            f"KnuckleGlow_{side}",
            (side * 0.96, -1.03, -0.68),
            (0.52, 0.08, 0.22),
            m["neon_red"],
            rot=(math.radians(-14), 0, side * math.radians(-18)),
            bevel=0.02,
        )

    setup_camera((-1.2, -4.85, 0.45), target=(0, -0.05, 0.08), lens=50)
    return OUT_DIR / "enemy_bruiser.png"


# =====================================================================
# 5. 黑冰防火墙 (enemy_ice)
# =====================================================================
def build_enemy_ice():
    clear_scene()
    m = palette()
    setup_render(448, 448, samples=32, transparent=True)
    setup_studio_lights(rim_left=(0.0, 0.85, 1.0), rim_right=(0.25, 0.48, 1.0))

    # 中心冰晶棱柱塔
    add_cyl("IceCore", (0, 0, 0.0), 0.42, 2.15, m["neon_cyan"], verts=6, bevel=0.03)
    add_cone("IceCapTop", (0, 0, 1.38), 0.62, 0.02, 0.85, m["ice_armor"], verts=6)
    add_cone("IceCapBot", (0, 0, -1.38), 0.62, 0.02, 0.85, m["ice_armor"], verts=6, rot=(math.radians(180), 0, 0))

    # 环绕 6 块悬浮全息六边形盾板
    for i in range(6):
        ang = i * (math.pi / 3.0) + 0.25
        r = 1.08
        x = math.cos(ang) * r
        y = math.sin(ang) * r
        z = 0.18 if i % 2 == 0 else -0.18
        rot = (math.radians(90), 0, ang + math.pi / 2.0)
        add_cyl(f"HexShield_{i}", (x, y, z), 0.46, 0.09, m["holo_cyan"], verts=6, rot=rot, bevel=0.015)
        add_torus(f"HexTrim_{i}", (x, y, z), 0.44, 0.025, m["ice_armor"], rot=rot, major_segs=6, minor_segs=8)

    # 尖锐防御反制棘刺环
    add_torus("FirewallRing", (0, 0, 0.0), 1.36, 0.04, m["neon_cyan"], rot=(math.radians(16), math.radians(-12), 0))
    for i in range(8):
        ang = i * (math.pi / 4.0)
        x = math.cos(ang) * 1.48
        y = math.sin(ang) * 1.48
        add_cone(f"Thorn_{i}", (x, y, 0), 0.11, 0.01, 0.42, m["chrome"], verts=4, rot=(0, math.radians(90), ang))

    setup_camera((-1.4, -4.9, 0.85), target=(0, 0, 0.0), lens=50)
    return OUT_DIR / "enemy_ice.png"


# =====================================================================
# 6. 【精英】审判官机甲 (enemy_mech)
# =====================================================================
def build_enemy_mech():
    clear_scene()
    m = palette()
    setup_render(448, 448, samples=32, transparent=True)
    setup_studio_lights(rim_left=(1.0, 0.72, 0.08), rim_right=(1.0, 0.14, 0.45))

    # 金黑重装审判官躯干
    add_box("MechChassis", (0, 0.05, -0.25), (1.35, 0.92, 1.45), m["dark_armor"], bevel=0.08)
    add_box("GoldAegis", (0, -0.44, -0.16), (0.98, 0.24, 0.96), m["gold_armor"], rot=(math.radians(8), 0, 0), bevel=0.05)
    add_box("CoreSlit", (0, -0.58, -0.15), (0.16, 0.08, 0.62), m["neon_amber"], bevel=0.01)

    # 冠冕重甲头颅 + 审判红光眼栏
    add_cyl("MechHead", (0, -0.05, 0.78), 0.46, 0.56, m["gold_armor"], verts=8, bevel=0.04)
    add_box("InquisitorEye", (0, -0.46, 0.78), (0.64, 0.14, 0.14), m["neon_magenta"], bevel=0.02)
    add_torus("DorsalHalo", (0, 0.42, 0.88), 1.15, 0.045, m["neon_amber"], rot=(math.radians(82), 0, 0))

    # 双肩三联重型机炮舱
    for side in (-1, 1):
        add_box(f"PodHousing_{side}", (side * 1.12, 0.02, 0.58), (0.68, 0.96, 0.68), m["gunmetal"], bevel=0.06)
        add_box(f"PodGold_{side}", (side * 1.12, 0.02, 0.94), (0.62, 0.84, 0.12), m["gold_armor"], bevel=0.02)
        for bx, bz in ((-0.15, 0.12), (0.15, 0.12), (0.0, -0.14)):
            add_cyl(
                f"Barrel_{side}_{bx}_{bz}",
                (side * 1.12 + bx, -0.68, 0.58 + bz),
                0.085,
                0.76,
                m["chrome"],
                verts=12,
                rot=(math.radians(90), 0, 0),
                bevel=0.01,
            )
            add_cyl(
                f"Muzzle_{side}_{bx}_{bz}",
                (side * 1.12 + bx, -1.06, 0.58 + bz),
                0.06,
                0.06,
                m["neon_amber"],
                verts=12,
                rot=(math.radians(90), 0, 0),
                bevel=0.0,
            )

    setup_camera((-1.35, -5.05, 0.68), target=(0, 0, 0.15), lens=50)
    return OUT_DIR / "enemy_mech.png"


# =====================================================================
# 7. 【BOSS】核心主脑 ZERO (enemy_boss) + 导出 .blend 源文件
# =====================================================================
def build_enemy_boss():
    clear_scene()
    m = palette()
    setup_render(640, 640, samples=36, transparent=True)
    setup_studio_lights(rim_left=(0.0, 0.95, 1.0), rim_right=(1.0, 0.12, 0.55))

    # 奇点核心球 + 几何外笼
    add_sphere("ZeroSingularity", (0, 0, 0), 0.64, m["neon_magenta"], segs=40)
    add_sphere("ZeroInnerEye", (0, -0.45, 0), 0.28, m["neon_white"], segs=32)
    cage = add_ico("ZeroCage", (0, 0, 0), 0.86, m["dark_armor"], subdiv=1)
    wf = cage.modifiers.new(name="Wireframe", type="WIREFRAME")
    wf.thickness = 0.075

    # 三层宏伟交错陀螺仪金环（带霓虹槽）
    rings = [
        (1.22, 0.085, (math.radians(65), math.radians(18), 0), m["gold_armor"], m["neon_cyan"]),
        (1.52, 0.075, (math.radians(-48), math.radians(52), 0), m["dark_armor"], m["neon_magenta"]),
        (1.80, 0.065, (math.radians(18), math.radians(-62), 0), m["chrome"], m["neon_cyan"]),
    ]
    for idx, (r, mr, rot, mat_body, mat_glow) in enumerate(rings):
        add_torus(f"GyroRing_{idx}", (0, 0, 0), r, mr, mat_body, rot=rot, major_segs=64, minor_segs=16)
        add_torus(f"GyroGlow_{idx}", (0, 0, 0), r + mr * 0.55, mr * 0.28, mat_glow, rot=rot, major_segs=64, minor_segs=10)

    # 8 座环绕悬浮尖塔冠冕方尖碑
    for i in range(8):
        ang = i * (math.pi / 4.0)
        r = 2.08
        x = math.cos(ang) * r
        y = math.sin(ang) * r
        z = math.sin(ang * 2) * 0.28
        rot = (0, math.radians(12), ang)
        add_cone(f"SpirePillarTop_{i}", (x, y, z + 0.35), 0.16, 0.02, 0.72, m["dark_armor"], verts=4, rot=rot)
        add_cone(f"SpirePillarBot_{i}", (x, y, z - 0.35), 0.16, 0.02, 0.72, m["gunmetal"], verts=4, rot=(math.radians(180), math.radians(-12), ang))
        add_box(f"SpireNode_{i}", (x * 0.94, y * 0.94, z), (0.10, 0.10, 0.24), m["neon_magenta"] if i % 2 == 0 else m["neon_cyan"], bevel=0.01)

    setup_camera((-1.65, -7.1, 0.92), target=(0, 0, 0), lens=50)

    # 保存 Boss ZERO 的可编辑 .blend 工程文件，方便后续直接在 Blender 里调整
    BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    return OUT_DIR / "enemy_boss.png"


# =====================================================================
# 8. 卡牌四大类型 3D 立体徽章 (Attack / Skill / Power / Overclock)
# =====================================================================
def build_emblem(kind):
    clear_scene()
    m = palette()
    setup_render(384, 256, samples=28, transparent=True)

    if kind == "attack":
        setup_studio_lights(rim_left=(1.0, 0.18, 0.32), rim_right=(1.0, 0.55, 0.08))
        add_cyl("HexBack", (0, 0.22, 0), 1.15, 0.16, m["dark_armor"], verts=6, rot=(math.radians(90), 0, 0), bevel=0.03)
        add_torus("HexGlow", (0, 0.12, 0), 1.06, 0.035, m["neon_red"], rot=(math.radians(90), 0, 0), major_segs=6)
        # 交叉光刃
        for side in (-1, 1):
            add_box(f"Blade_{side}", (0, -0.08, 0), (0.20, 0.08, 2.05), m["chrome"], rot=(0, side * math.radians(42), 0), bevel=0.02)
            add_box(f"BladeEdge_{side}", (0, -0.14, 0), (0.08, 0.06, 1.92), m["neon_red"], rot=(0, side * math.radians(42), 0), bevel=0.01)
        add_ico("CoreSpark", (0, -0.22, 0), 0.28, m["neon_amber"], subdiv=1)

    elif kind == "skill":
        setup_studio_lights(rim_left=(0.0, 0.92, 1.0), rim_right=(0.15, 0.45, 1.0))
        add_cyl("ShieldOuter", (0, 0.15, 0), 1.15, 0.18, m["ice_armor"], verts=6, rot=(math.radians(90), 0, math.radians(30)), bevel=0.04)
        add_cyl("ShieldMid", (0, -0.02, 0), 0.84, 0.18, m["holo_cyan"], verts=6, rot=(math.radians(90), 0, math.radians(30)), bevel=0.03)
        add_torus("ShieldRing", (0, -0.16, 0), 0.98, 0.04, m["neon_cyan"], rot=(math.radians(90), 0, 0), major_segs=6)
        add_ico("ShieldGem", (0, -0.22, 0), 0.30, m["neon_white"], subdiv=1)

    elif kind == "power":
        setup_studio_lights(rim_left=(1.0, 0.72, 0.08), rim_right=(0.0, 0.9, 1.0))
        add_sphere("PowerCore", (0, 0, 0), 0.42, m["neon_amber"], segs=32)
        add_torus("Orbit1", (0, 0, 0), 0.96, 0.06, m["gold_armor"], rot=(math.radians(60), math.radians(24), 0))
        add_torus("Orbit2", (0, 0, 0), 0.96, 0.06, m["gold_armor"], rot=(math.radians(-60), math.radians(24), 0))
        add_torus("OrbitGlow", (0, 0, 0), 1.16, 0.032, m["neon_amber"], rot=(math.radians(84), 0, 0))
        for i in range(4):
            ang = i * math.pi / 2.0 + math.pi / 4.0
            add_ico(f"Shard_{i}", (math.cos(ang) * 1.15, -0.1, math.sin(ang) * 0.78), 0.14, m["neon_cyan"], subdiv=1)

    else:  # overclock
        setup_studio_lights(rim_left=(1.0, 0.14, 0.55), rim_right=(1.0, 0.62, 0.05))
        add_cyl("TurbineDisc", (0, 0.22, 0), 1.02, 0.14, m["dark_armor"], verts=8, rot=(math.radians(90), 0, 0), bevel=0.03)
        add_torus("TurbineOuter", (0, 0.06, 0), 1.06, 0.09, m["gunmetal"], rot=(math.radians(82), 0, 0))
        add_torus("TurbineNeon1", (0, 0.0, 0), 1.06, 0.036, m["neon_magenta"], rot=(math.radians(82), 0, 0))
        add_torus("TurbineNeon2", (0, -0.06, 0), 0.70, 0.042, m["neon_amber"], rot=(math.radians(64), math.radians(28), 0))
        # 立体双尖闪电棱晶核心
        add_cone("BoltUp", (0.14, -0.18, 0.34), 0.24, 0.02, 0.78, m["neon_magenta"], verts=4, rot=(0, math.radians(-18), 0))
        add_cone("BoltDown", (-0.14, -0.18, -0.34), 0.24, 0.02, 0.78, m["neon_amber"], verts=4, rot=(math.radians(180), math.radians(-18), 0))
        add_ico("BoltCore", (0, -0.22, 0), 0.22, m["neon_white"], subdiv=1)

    setup_camera((0.0, -4.65, 0.12), target=(0, 0, 0), lens=50)
    return OUT_DIR / f"emblem_{kind}.png"


# =====================================================================
# 9. 赛博霓虹竞技场 3D 全景背景 (bg_arena.png, 1280x720)
# =====================================================================
def build_bg_arena():
    clear_scene()
    m = palette()
    setup_render(1280, 720, samples=32, transparent=False, glare=True)

    # 暗黑反光金属地面
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 8, -1.6))
    floor = bpy.context.active_object
    floor.name = "CyberFloor"
    floor_mat = make_pbr_mat("WetCyberFloor", (0.015, 0.022, 0.04), metallic=0.85, roughness=0.14, coat=0.6)
    apply_mat(floor, floor_mat)

    # 地面透视发光青色网格线
    for x in range(-10, 11, 2):
        add_box(f"GridX_{x}", (x, 9, -1.58), (0.035, 24.0, 0.015), m["neon_cyan"], bevel=0.0)
    for y in range(-2, 22, 2):
        add_box(f"GridY_{y}", (0, y, -1.58), (22.0, 0.035, 0.015), m["neon_cyan"], bevel=0.0)

    # 两侧纵深赛博高塔柱群（带青/品红垂直灯条）
    for idx, y in enumerate((2, 6, 10, 14, 18)):
        for side in (-1, 1):
            px = side * (4.8 + idx * 0.45)
            add_box(f"Pillar_{side}_{idx}", (px, y, 2.2), (1.1, 1.1, 8.2), m["dark_armor"], bevel=0.06)
            glow_mat = m["neon_magenta"] if idx % 2 == 1 else m["neon_cyan"]
            add_box(f"PillarStrip_{side}_{idx}", (px - side * 0.56, y, 2.2), (0.07, 0.14, 7.6), glow_mat, bevel=0.0)

    # 远景巨型霓虹尖塔传送门核心
    add_torus("PortalOuter", (0, 17.5, 2.2), 4.6, 0.18, m["dark_armor"], rot=(math.radians(90), 0, 0), major_segs=64)
    add_torus("PortalGlowCyan", (0, 17.3, 2.2), 4.45, 0.08, m["neon_cyan"], rot=(math.radians(90), 0, 0), major_segs=64)
    add_torus("PortalGlowMag", (0, 17.6, 2.2), 3.35, 0.07, m["neon_magenta"], rot=(math.radians(90), 0, 0), major_segs=64)
    add_torus("PortalRingTilt", (0, 17.4, 2.2), 2.55, 0.06, m["neon_amber"], rot=(math.radians(72), math.radians(24), 0), major_segs=48)

    # 顶部高空悬架梁
    for y in (4, 10, 16):
        add_box(f"Arch_{y}", (0, y, 6.2), (14.0, 0.6, 0.55), m["dark_armor"], bevel=0.04)

    # 场景主氛围光
    add_area_light("ArenaCyan", (-5.0, 5.0, 4.5), (0, 10, 0), energy=480, color=(0.0, 0.85, 1.0), size=4.0)
    add_area_light("ArenaMagenta", (5.0, 9.0, 4.2), (0, 12, 0), energy=520, color=(1.0, 0.12, 0.52), size=4.0)

    setup_camera((0.0, -5.2, 1.25), target=(0, 12.0, 1.65), lens=28)
    return OUT_DIR / "bg_arena.png"


BUILDERS = {
    "hero_k09": build_hero_k09,
    "enemy_drone": build_enemy_drone,
    "enemy_stalker": build_enemy_stalker,
    "enemy_bruiser": build_enemy_bruiser,
    "enemy_ice": build_enemy_ice,
    "enemy_mech": build_enemy_mech,
    "enemy_boss": build_enemy_boss,
    "emblem_attack": lambda: build_emblem("attack"),
    "emblem_skill": lambda: build_emblem("skill"),
    "emblem_power": lambda: build_emblem("power"),
    "emblem_overclock": lambda: build_emblem("overclock"),
    "bg_arena": build_bg_arena,
}


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

    if "--only" in argv:
        idx = argv.index("--only")
        targets = argv[idx + 1 :]
    else:
        targets = list(BUILDERS.keys())

    t_all = time.time()
    for name in targets:
        if name not in BUILDERS:
            print(f"[WARN] Unknown asset: {name}")
            continue
        t0 = time.time()
        out_path = BUILDERS[name]()
        bpy.context.scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        print(f"[OK] Rendered {name:18s} -> {out_path.relative_to(ROOT)} ({time.time() - t0:.1f}s)")

    print(f"\nALL DONE ({len(targets)} assets) in {time.time() - t_all:.1f}s")


if __name__ == "__main__":
    main()

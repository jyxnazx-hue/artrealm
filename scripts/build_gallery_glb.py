import math
import os
import bpy  # type: ignore[import-not-found]
import bmesh  # type: ignore[import-not-found]
from mathutils import Matrix, Vector  # type: ignore[import-not-found]

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
OUT_DIR = os.path.join(ROOT_DIR, "public", "models")
OUT_GLB = os.path.join(OUT_DIR, "artrealm-gallery.glb")

# Exact dimensions synchronized with ArtRealm Scene.tsx
WALL_RADIUS = 15.0
BAY_ARC = 0.55
WALL_HEIGHT = 4.15
HALF_H = WALL_HEIGHT * 0.5


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_material(name, hex_rgb, roughness=0.75, metallic=0.0, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new(type="ShaderNodeOutputMaterial")
    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*hex_rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.35

    if emission_hex is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission_hex, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    # Subtle procedural micro-grain bump for tactile stone/plaster/wood realism
    tex_coord = nodes.new(type="ShaderNodeTexCoord")
    noise = nodes.new(type="ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 85.0
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.65

    bump = nodes.new(type="ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.045 if metallic < 0.3 else 0.025
    bump.inputs["Distance"].default_value = 0.004

    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def hex_to_linear(hex_str):
    h = hex_str.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def create_materials():
    return {
        # Mid-dark stone-taupe & smoked olive-umber plaster (makes all art movements pop)
        "plaster_wall": make_pbr_material("PlasterWall", hex_to_linear("#4B4338"), roughness=0.86, metallic=0.02),
        "plaster_recess": make_pbr_material("PlasterRecess", hex_to_linear("#3E372D"), roughness=0.88, metallic=0.02),
        # Carved warm limestone & bronze stone for friezes, capitals, and pilasters
        "limestone": make_pbr_material("LimestoneCarved", hex_to_linear("#8A7D68"), roughness=0.72, metallic=0.04),
        "limestone_light": make_pbr_material("LimestoneHighlight", hex_to_linear("#A6977E"), roughness=0.68, metallic=0.05),
        "limestone_shadow": make_pbr_material("LimestoneFlute", hex_to_linear("#5E5445"), roughness=0.82, metallic=0.04),
        # Deep fumed walnut-bronze for dado rails, skirting, and outer frame lips
        "walnut_dark": make_pbr_material("WalnutDark", hex_to_linear("#291E15"), roughness=0.52, metallic=0.12),
        "walnut_mid": make_pbr_material("WalnutMid", hex_to_linear("#3B2C1F"), roughness=0.58, metallic=0.10),
        # Burnished antique bronze-gold for frame coves, capitals, and frieze accents
        "antique_gold": make_pbr_material("AntiqueGold", hex_to_linear("#B3904E"), roughness=0.34, metallic=0.78),
        "burnished_gold": make_pbr_material("BurnishedGold", hex_to_linear("#D4B46E"), roughness=0.28, metallic=0.84),
        "shadow_rabbet": make_pbr_material("ShadowRabbet", hex_to_linear("#160F0A"), roughness=0.92, metallic=0.0),
        # Coffered ceiling & warm sunlit enfilade portal glow
        "coffer_wood": make_pbr_material("CofferCeiling", hex_to_linear("#362B20"), roughness=0.76, metallic=0.06),
        "portal_glow": make_pbr_material(
            "PortalSkylight",
            hex_to_linear("#F2DFB8"),
            roughness=0.9,
            metallic=0.0,
            emission_hex=hex_to_linear("#F2DFB8"),
            emission_strength=1.15,
        ),
    }


def add_beveled_box(name, size, location, material, parent=None, bevel_width=0.004, rotation=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel_width > 0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel_width,
            segments=2,
            affect="EDGES",
            clamp_overlap=True,
        )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    obj.data.materials.append(material)
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def arc_point_and_yaw(theta, radial_inset=0.0):
    """
    Maps angular coordinate `theta` along the concave wall to Blender (x, y, rot_z)
    so front faces point along -Y (which exports to Three.js +Z toward camera).
    """
    r = WALL_RADIUS - radial_inset
    x = math.sin(theta) * r
    y = math.cos(theta) * r - WALL_RADIUS
    rot_z = -theta
    return x, y, rot_z


def build_swept_arc_mesh(name, arc_span, profile_points, material, segments=48, parent=None):
    """
    Sweeps a 2D cross-section [(radial_inset, z_height), ...] along the concave bay arc.
    """
    bm = bmesh.new()
    theta_start = -arc_span * 0.5
    rings = []

    for i in range(segments + 1):
        t = i / segments
        theta = theta_start + t * arc_span
        sin_t = math.sin(theta)
        cos_t = math.cos(theta)
        ring_verts = []
        for inset, z_val in profile_points:
            r = WALL_RADIUS - inset
            vx = sin_t * r
            vy = cos_t * r - WALL_RADIUS
            ring_verts.append(bm.verts.new((vx, vy, z_val)))
        rings.append(ring_verts)

    for i in range(segments):
        for j in range(len(profile_points) - 1):
            v1 = rings[i][j]
            v2 = rings[i + 1][j]
            v3 = rings[i + 1][j + 1]
            v4 = rings[i][j + 1]
            bm.faces.new((v1, v4, v3, v2))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = False

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


# ==============================================================================
# 1. BAY ARCHITECTURE (Curved Plaster Wall + Carved Greek-Key Frieze + Dado)
# ==============================================================================
def build_bay_architecture(mats):
    root = bpy.data.objects.new("BayArchitecture", None)
    bpy.context.collection.objects.link(root)

    # Main mid-dark stone-taupe concave plaster field
    build_swept_arc_mesh(
        "Bay_PlasterField",
        BAY_ARC,
        [(0.0, -HALF_H), (0.0, HALF_H)],
        mats["plaster_wall"],
        segments=48,
        parent=root,
    )

    # Stepped Upper Crown Cornice (z = +1.88 .. +2.075)
    build_swept_arc_mesh(
        "Bay_CrownCornice",
        BAY_ARC,
        [
            (0.0, HALF_H),
            (0.14, HALF_H),
            (0.14, HALF_H - 0.05),
            (0.11, HALF_H - 0.06),
            (0.11, HALF_H - 0.11),
            (0.07, HALF_H - 0.13),
            (0.07, HALF_H - 0.17),
            (0.0, HALF_H - 0.185),
        ],
        mats["limestone_light"],
        segments=48,
        parent=root,
    )

    # Lower Frieze Architrave Beam (z = +1.56 .. +1.62)
    build_swept_arc_mesh(
        "Bay_FriezeArchitrave",
        BAY_ARC,
        [
            (0.0, HALF_H - 0.48),
            (0.055, HALF_H - 0.485),
            (0.065, HALF_H - 0.51),
            (0.055, HALF_H - 0.535),
            (0.0, HALF_H - 0.54),
        ],
        mats["limestone"],
        segments=48,
        parent=root,
    )

    # Carved 3D Greek-Key Meander & Dentil Relief along Upper Frieze (z = +1.64 .. +1.86)
    frieze_z = HALF_H - 0.34
    meander_count = 18
    for i in range(meander_count):
        u = (i + 0.5) / meander_count - 0.5
        theta = u * (BAY_ARC - 0.04)
        px, py, rot_z = arc_point_and_yaw(theta, radial_inset=0.024)

        # Outer carved limestone meander frame
        add_beveled_box(
            f"Frieze_Meander_{i}",
            (0.32, 0.028, 0.17),
            (px, py, frieze_z),
            mats["limestone_light"],
            parent=root,
            bevel_width=0.003,
            rotation=(0, 0, rot_z),
        )
        # Inner antique-gold Greek-key spiral core
        gx, gy, _ = arc_point_and_yaw(theta, radial_inset=0.036)
        add_beveled_box(
            f"Frieze_GoldCore_{i}",
            (0.18, 0.02, 0.09),
            (gx, gy, frieze_z),
            mats["antique_gold"],
            parent=root,
            bevel_width=0.002,
            rotation=(0, 0, rot_z),
        )

    # Dentil blocks beneath top cornice
    dentil_count = 36
    for i in range(dentil_count):
        u = (i + 0.5) / dentil_count - 0.5
        theta = u * (BAY_ARC - 0.02)
        dx, dy, rot_z = arc_point_and_yaw(theta, radial_inset=0.055)
        add_beveled_box(
            f"Cornice_Dentil_{i}",
            (0.09, 0.04, 0.055),
            (dx, dy, HALF_H - 0.20),
            mats["limestone_light"],
            parent=root,
            bevel_width=0.002,
            rotation=(0, 0, rot_z),
        )

    # Lower Wainscot Dado Chair Rail (z = -1.175) & Dark Walnut Skirting Baseboard (0.18m)
    dado_top_z = -HALF_H + 0.90
    build_swept_arc_mesh(
        "Bay_DadoChairRail",
        BAY_ARC,
        [
            (0.0, dado_top_z + 0.035),
            (0.055, dado_top_z + 0.028),
            (0.065, dado_top_z),
            (0.055, dado_top_z - 0.028),
            (0.0, dado_top_z - 0.035),
        ],
        mats["walnut_mid"],
        segments=48,
        parent=root,
    )

    build_swept_arc_mesh(
        "Bay_SkirtingBaseboard",
        BAY_ARC,
        [
            (0.0, -HALF_H + 0.18),
            (0.045, -HALF_H + 0.17),
            (0.055, -HALF_H + 0.14),
            (0.055, -HALF_H),
            (0.0, -HALF_H),
        ],
        mats["walnut_dark"],
        segments=48,
        parent=root,
    )

    # 3 Recessed Wainscot Dado Panels matching the 3 artwork slots
    for idx, slot_theta in enumerate([-0.172, 0.0, 0.172]):
        wx, wy, rot_z = arc_point_and_yaw(slot_theta, radial_inset=0.022)
        panel_w = 2.05 if idx == 1 else 1.85
        add_beveled_box(
            f"Dado_PanelOuter_{idx}",
            (panel_w, 0.026, 0.56),
            (wx, wy, -HALF_H + 0.53),
            mats["walnut_mid"],
            parent=root,
            bevel_width=0.004,
            rotation=(0, 0, rot_z),
        )
        rx, ry, _ = arc_point_and_yaw(slot_theta, radial_inset=0.032)
        add_beveled_box(
            f"Dado_PanelInner_{idx}",
            (panel_w - 0.14, 0.016, 0.42),
            (rx, ry, -HALF_H + 0.53),
            mats["plaster_recess"],
            parent=root,
            bevel_width=0.003,
            rotation=(0, 0, rot_z),
        )

    # Coffered Ceiling Canopy (z = +2.075)
    build_swept_arc_mesh(
        "Bay_CeilingCoffered",
        BAY_ARC + 0.04,
        [(0.0, HALF_H + 0.005), (5.5, HALF_H + 0.005)],
        mats["coffer_wood"],
        segments=32,
        parent=root,
    )

    return root


# ==============================================================================
# 2. FLUTED PILASTER (5 Concave Flutes + Corinthian Capital + Attic Base)
# ==============================================================================
def build_fluted_pilaster(mats):
    root = bpy.data.objects.new("FlutedPilaster", None)
    bpy.context.collection.objects.link(root)

    shaft_w = 0.32
    shaft_d = 0.20
    shaft_h = 3.52

    # Main beveled limestone-bronze shaft
    add_beveled_box(
        "Pilaster_Shaft",
        (shaft_w, shaft_d, shaft_h),
        (0, -shaft_d * 0.5, 0),
        mats["limestone"],
        parent=root,
        bevel_width=0.006,
    )

    # 5 Concave Fluting Channels with raised carved fillets on the front (-Y) face
    flute_xs = [-0.096, -0.048, 0.0, 0.048, 0.096]
    for i, fx in enumerate(flute_xs):
        add_beveled_box(
            f"Pilaster_Flute_{i}",
            (0.024, 0.016, shaft_h - 0.26),
            (fx, -shaft_d - 0.002, 0),
            mats["limestone_shadow"],
            parent=root,
            bevel_width=0.004,
        )

    # Corinthian / Ionic Capital with Antique-Gold Astragal & Twin Volutes
    add_beveled_box(
        "Pilaster_CapAstragal",
        (0.36, 0.23, 0.028),
        (0, -0.115, 1.77),
        mats["antique_gold"],
        parent=root,
        bevel_width=0.004,
    )
    add_beveled_box(
        "Pilaster_CapBell",
        (0.41, 0.27, 0.11),
        (0, -0.135, 1.84),
        mats["limestone_light"],
        parent=root,
        bevel_width=0.006,
    )
    add_beveled_box(
        "Pilaster_CapGoldFillet",
        (0.44, 0.29, 0.022),
        (0, -0.145, 1.91),
        mats["burnished_gold"],
        parent=root,
        bevel_width=0.003,
    )
    add_beveled_box(
        "Pilaster_CapAbacus",
        (0.48, 0.32, 0.10),
        (0, -0.16, 1.98),
        mats["limestone_light"],
        parent=root,
        bevel_width=0.006,
    )

    # Twin carved volute scrolls on capital
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=20,
            radius=0.042,
            depth=0.06,
            location=(side * 0.18, -0.25, 1.85),
            rotation=(math.pi * 0.5, 0, 0),
        )
        vol = bpy.context.active_object
        vol.name = f"Pilaster_Volute_{side}"
        vol.data.materials.append(mats["antique_gold"])
        vol.parent = root

    # Stepped Attic Base Plinth
    add_beveled_box(
        "Pilaster_BaseTorusUpper",
        (0.37, 0.24, 0.07),
        (0, -0.12, -1.80),
        mats["limestone"],
        parent=root,
        bevel_width=0.006,
    )
    add_beveled_box(
        "Pilaster_BaseScotia",
        (0.43, 0.28, 0.10),
        (0, -0.14, -1.89),
        mats["walnut_mid"],
        parent=root,
        bevel_width=0.006,
    )
    add_beveled_box(
        "Pilaster_BasePlinth",
        (0.49, 0.32, 0.13),
        (0, -0.16, -2.01),
        mats["walnut_dark"],
        parent=root,
        bevel_width=0.006,
    )

    return root


# ==============================================================================
# 3. STEPPED ANTIQUE-GOLD MUSEUM FRAME (Modular 9-Slice Kit — Zero Stretching)
# ==============================================================================
def build_stepped_gold_frame_kit(mats):
    """
    Creates unit-length (1.0m) stepped 3D museum frame rails and mitered corner blocks
    (matching image_48fe6b.jpg) so R3F can assemble crisp frames for any canvas size.
    """
    root = bpy.data.objects.new("SteppedGoldFrameKit", None)
    bpy.context.collection.objects.link(root)

    # Unit Horizontal Rail (1.0m wide along X, 0.095m tall along Z, 0.068m deep along -Y)
    # Step 1: Dark patinated outer lip
    add_beveled_box(
        "FrameRailH_Outer",
        (1.0, 0.068, 0.095),
        (0, -0.034, 0),
        mats["walnut_dark"],
        parent=root,
        bevel_width=0.004,
    )
    # Step 2: Carved antique-gold main cove
    add_beveled_box(
        "FrameRailH_GoldCove",
        (1.0, 0.056, 0.068),
        (0, -0.048, 0),
        mats["antique_gold"],
        parent=root,
        bevel_width=0.006,
    )
    # Step 3: Burnished inner gilt fillet ridge
    add_beveled_box(
        "FrameRailH_InnerGilt",
        (1.0, 0.042, 0.036),
        (0, -0.058, 0),
        mats["burnished_gold"],
        parent=root,
        bevel_width=0.004,
    )
    # Step 4: Deep shadow rabbet
    add_beveled_box(
        "FrameRailH_Rabbet",
        (1.0, 0.024, 0.018),
        (0, -0.052, 0),
        mats["shadow_rabbet"],
        parent=root,
        bevel_width=0.002,
    )

    # Sculpted Corner Rosette Boss (0.105m x 0.105m)
    add_beveled_box(
        "FrameCorner_Outer",
        (0.106, 0.074, 0.106),
        (0, -0.037, 0),
        mats["walnut_dark"],
        parent=root,
        bevel_width=0.005,
    )
    add_beveled_box(
        "FrameCorner_GoldBoss",
        (0.084, 0.064, 0.084),
        (0, -0.052, 0),
        mats["burnished_gold"],
        parent=root,
        bevel_width=0.008,
    )
    add_beveled_box(
        "FrameCorner_CenterLeaf",
        (0.044, 0.058, 0.044),
        (0, -0.062, 0),
        mats["antique_gold"],
        parent=root,
        bevel_width=0.006,
    )

    return root


# ==============================================================================
# 4. ENFILADE ARCHWAY THRESHOLD (0.65m Deep Coffered Reveal + Sunlit Portal)
# ==============================================================================
def build_enfilade_archway(mats):
    root = bpy.data.objects.new("EnfiladeArchway", None)
    bpy.context.collection.objects.link(root)

    reveal_depth = 0.65
    inner_r = 0.82
    outer_r = 1.00

    # Flanking Archway Piers
    for side in (-1, 1):
        add_beveled_box(
            f"Arch_Pier_{side}",
            (0.42, reveal_depth, 2.86),
            (side * 1.03, -reveal_depth * 0.5, -0.64),
            mats["limestone"],
            parent=root,
            bevel_width=0.008,
        )
        # Impost capital where semicircular arch springs
        add_beveled_box(
            f"Arch_ImpostCap_{side}",
            (0.50, reveal_depth + 0.06, 0.11),
            (side * 1.03, -reveal_depth * 0.5, 0.80),
            mats["limestone_light"],
            parent=root,
            bevel_width=0.006,
        )
        add_beveled_box(
            f"Arch_ImpostGold_{side}",
            (0.52, reveal_depth + 0.08, 0.025),
            (side * 1.03, -reveal_depth * 0.5, 0.86),
            mats["antique_gold"],
            parent=root,
            bevel_width=0.003,
        )
        # Pier base plinth
        add_beveled_box(
            f"Arch_PierBase_{side}",
            (0.50, reveal_depth + 0.06, 0.18),
            (side * 1.03, -reveal_depth * 0.5, -1.98),
            mats["walnut_dark"],
            parent=root,
            bevel_width=0.006,
        )

    # Semicircular Extruded Spandrel & Molded Archivolt
    curve_segs = 48
    spandrel_verts = []
    # Outer rectangle top & sides, semicircular arch cutout bottom
    spandrel_verts.append((-1.24, 0.84))
    spandrel_verts.append((-1.24, 1.92))
    spandrel_verts.append((1.24, 1.92))
    spandrel_verts.append((1.24, 0.84))
    for i in range(curve_segs + 1):
        ang = (i / curve_segs) * math.pi
        spandrel_verts.append((math.cos(ang) * inner_r, 0.84 + math.sin(ang) * inner_r))

    bm = bmesh.new()
    front_v = [bm.verts.new((vx, -reveal_depth, vz)) for vx, vz in spandrel_verts]
    back_v = [bm.verts.new((vx, 0.0, vz)) for vx, vz in spandrel_verts]
    bm.faces.new(front_v)
    bm.faces.new(list(reversed(back_v)))
    n = len(spandrel_verts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front_v[i], back_v[i], back_v[j], front_v[j]))

    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.006, segments=2, affect="EDGES", clamp_overlap=True)
    spandrel_mesh = bpy.data.meshes.new("Arch_Spandrel")
    bm.to_mesh(spandrel_mesh)
    bm.free()

    spandrel_obj = bpy.data.objects.new("Arch_Spandrel", spandrel_mesh)
    spandrel_obj.data.materials.append(mats["limestone"])
    bpy.context.collection.objects.link(spandrel_obj)
    spandrel_obj.parent = root

    # Raised Archivolt Voussoir Blocks + Carved Keystone
    for i in range(21):
        ang = (i / 20.0) * math.pi
        mid_r = (inner_r + outer_r) * 0.5
        vx = math.cos(ang) * mid_r
        vz = 0.84 + math.sin(ang) * mid_r
        is_keystone = i == 10
        add_beveled_box(
            f"Arch_Voussoir_{i}",
            (0.22 if is_keystone else 0.14, reveal_depth + 0.06, 0.24 if is_keystone else 0.16),
            (vx, -reveal_depth * 0.5, vz),
            mats["burnished_gold"] if is_keystone else mats["limestone_light"],
            parent=root,
            bevel_width=0.005,
            rotation=(0, ang - math.pi * 0.5, 0),
        )

    # Upper Entablature Lintel over Archway
    add_beveled_box(
        "Arch_UpperLintel",
        (2.58, reveal_depth + 0.10, 0.14),
        (0, -reveal_depth * 0.5, 1.98),
        mats["limestone_light"],
        parent=root,
        bevel_width=0.006,
    )

    # Sunlit Enfilade Portal Backdrop inside the 0.65m Reveal
    bpy.ops.mesh.primitive_plane_add(
        size=1.0,
        location=(0, -0.02, -0.15),
        rotation=(math.pi * 0.5, 0, 0),
    )
    portal_plane = bpy.context.active_object
    portal_plane.name = "Arch_SunlitPortal"
    portal_plane.scale = (1.72, 3.85, 1.0)
    portal_plane.data.materials.append(mats["portal_glow"])
    portal_plane.parent = root

    # Marble & Oak Threshold Step
    add_beveled_box(
        "Arch_ThresholdStep",
        (1.74, reveal_depth + 0.08, 0.05),
        (0, -reveal_depth * 0.5, -2.05),
        mats["walnut_mid"],
        parent=root,
        bevel_width=0.005,
    )

    return root


def main():
    clear_scene()
    mats = create_materials()

    build_bay_architecture(mats)
    build_fluted_pilaster(mats)
    build_stepped_gold_frame_kit(mats)
    build_enfilade_archway(mats)

    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=False,
        export_apply=True,
        export_yup=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"Exported clean Blender gallery kit to: {OUT_GLB}")


if __name__ == "__main__":
    main()
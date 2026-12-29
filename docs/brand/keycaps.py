"""Personify's 3D keycaps. Blender renders them:
blender -b --python keycaps.py -- <icon|row> <out.png> [width] [samples] [font.ttf] [ground color] [aspect] [camera y]
"""
import math, sys
import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
SCENE, OUT = args[0], args[1]
WIDTH = int(args[2]) if len(args) > 2 else 512
SAMPLES = int(args[3]) if len(args) > 3 else 64
FONT = args[4] if len(args) > 4 else None
GROUND = args[5] if len(args) > 5 else '#1B1638'

VIOLET, CREAM, INK, RED = '#6A55F0', '#F4EBDD', '#221C46', '#F2432F'
HEIGHT = 10.0
DISH = 0.9
# Size, place, how far it leans back, how far it is cocked to the side.
HAT = (1.12, (-1.5, 5.9, HEIGHT - 2.4), -50, 15)


def rgb(hex_color):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(hex_color[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1.0,)


def material(name, color, rough=0.42, sheen=0.0, bump=0.0, scale=6.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    p = nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = rgb(color)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Sheen Weight'].default_value = sheen
    p.inputs['Sheen Roughness'].default_value = 0.4
    if bump:
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 6
        coords = nodes.new('ShaderNodeTexCoord')
        b = nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = bump
        b.inputs['Distance'].default_value = 0.1
        links.new(coords.outputs['Object'], noise.inputs['Vector'])
        links.new(noise.outputs['Fac'], b.inputs['Height'])
        links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


def mesh(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set('use_smooth', [True] * len(faces))
    me.update()
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(mat)
    bpy.context.collection.objects.link(o)
    return o


def surface(x, y):
    """Height of the dished top at a point."""
    return HEIGHT - DISH * max(0.0, 1 - (x * x + y * y) / 62.0)


def rounded_square(half, radius, n):
    pts = []
    for q in range(4):
        cx = (half - radius) * (1 if q in (0, 3) else -1)
        cy = (half - radius) * (1 if q in (0, 1) else -1)
        for i in range(n):
            a = math.pi / 2 * (q + i / (n - 1))
            pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return pts


def keycap(name, color, at=(0, 0, 0)):
    n = 20
    rings = [(8.7, 2.3, 0.0), (9.0, 2.5, 0.35)]
    rings += [(9.0 - 0.95 * t ** 1.15, 2.5 + 0.7 * t, 0.35 + 7.9 * t) for t in [i / 10 for i in range(1, 11)]]
    # The rounded edge between the skirt and the top.
    for i in range(1, 9):
        a = math.pi / 2 * i / 8
        rings.append((8.05 - 1.25 * (1 - math.cos(a)), 3.2 - 0.7 * (1 - math.cos(a)), 8.25 + 1.6 * math.sin(a)))
    verts, faces = [], []
    for half, radius, z in rings:
        verts += [(x, y, z) for x, y in rounded_square(half, radius, n)]
    edge = rounded_square(6.8, 2.5, n)
    rim = len(rings)
    for i in range(1, 25):
        k = 1 - i / 24
        ease = min(1.0, i / 5)
        verts += [(x * k, y * k, 9.85 * (1 - ease) + surface(x * k, y * k) * ease) for x, y in edge]
    m = 4 * n
    for r in range(rim + 24 - 1):
        for i in range(m):
            j = (i + 1) % m
            faces.append((r * m + i, r * m + j, (r + 1) * m + j, (r + 1) * m + i))
    o = mesh(name, verts, faces, material(name, color, 0.4, bump=0.05, scale=9))
    o.location = at
    return o


def tube(name, points, mat, parent):
    """A tapered stroke lying on the top: points are (x, y, radius)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u, cu.use_fill_caps = '3D', 1.0, 10, 24, True
    s = cu.splines.new('NURBS')
    s.points.add(len(points) - 1)
    for p, (x, y, r) in zip(s.points, points):
        p.co = (x, y, surface(x, y) + r * 0.12, 1)
        p.radius = r
    s.use_endpoint_u, s.order_u = True, 4
    o = bpy.data.objects.new(name, cu)
    o.data.materials.append(mat)
    o.parent = parent
    bpy.context.collection.objects.link(o)
    return o


def ball(name, at, scale, mat, parent):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=at)
    o = bpy.context.object
    o.name, o.scale, o.parent = name, scale, parent
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def face(cap):
    """Two eyes, and a curly brace on its side for a mustache."""
    cream = material('cream', CREAM, 0.35)
    for x in (-2.7, 2.7):
        y = 0.75
        ball('eye', (x, y, surface(x, y) - 0.05), (1.05, 1.6, 0.6), cream, cap)
    y0 = -3.2
    for side in (-1, 1):
        pts = [(6.0, 2.3, 0.2), (6.05, 1.0, 0.46), (5.3, 0.05, 0.82), (3.7, 0.1, 1.08), (2.2, 0.3, 1.14), (0.95, 0.2, 1.06), (0.22, -0.55, 0.78), (0.0, -1.3, 0.5), (0.0, -2.0, 0.3)]
        tube('brace', [(side * x, y0 + y, r) for x, y, r in pts], cream, cap)


def beret(cap):
    felt = material('felt', RED, 0.85, sheen=0.5, bump=0.35, scale=7)
    band = material('band', '#C42E22', 0.8, sheen=0.3, bump=0.3, scale=9)
    profile = [(4.2, 0.2), (4.7, 0.75), (5.7, 1.2), (6.9, 1.75), (7.55, 2.5), (7.4, 3.3), (6.5, 4.05), (5.0, 4.6), (3.2, 4.95), (1.5, 5.05), (0.0, 5.0)]
    n, verts, faces = 96, [], []
    for r, z in profile:
        for i in range(n):
            a = 2 * math.pi * i / n
            x, y = r * math.cos(a), r * math.sin(a)
            # The cloth flops to the right and has a few soft folds.
            lift = (z / 5) * r
            fold = 0.13 * lift * math.sin(3 * a + 0.8) * 0.5
            verts.append((x * (1 + 0.035 * z) + 0.32 * z, y, z - 0.012 * lift * max(0, x) * 1.8 + fold * 0.35))
    for r in range(len(profile) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    hat = mesh('beret', verts, faces, felt)
    sub = hat.modifiers.new('sub', 'SUBSURF')
    sub.levels = sub.render_levels = 2
    bpy.ops.mesh.primitive_torus_add(major_radius=4.35, minor_radius=0.5, major_segments=96, minor_segments=24, location=(0.05, 0, 0.3))
    ring = bpy.context.object
    ring.scale = (1, 1, 1.15)
    ring.data.materials.append(band)
    bpy.ops.object.shade_smooth()
    ring.parent = hat
    stem = ball('stem', (1.75, 0, 5.45), (0.42, 0.42, 0.95), felt, hat)
    stem.rotation_euler = (0, 0.35, 0)
    hat.parent = cap
    hat.scale = (HAT[0],) * 3
    hat.location = HAT[1]
    # Worn on the back edge: its axis points away from the face, and a little to the side.
    hat.rotation_euler = (Matrix.Rotation(math.radians(HAT[3]), 3, 'Z') @ Matrix.Rotation(math.radians(HAT[2]), 3, 'X')).to_euler()


def legend(cap, letter):
    cu = bpy.data.curves.new('legend', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y = letter, 12.5, 'CENTER', 'CENTER'
    cu.extrude, cu.bevel_depth, cu.resolution_u = 0.10, 0.04, 16
    if FONT:
        cu.font = bpy.data.fonts.load(FONT)
    o = bpy.data.objects.new('legend', cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(material('ink', INK, 0.7))
    bpy.context.view_layer.update()
    # Center what is drawn, not the line box of the font.
    xs, ys = [c[0] for c in o.bound_box], [c[1] for c in o.bound_box]
    o.location = (-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, HEIGHT - DISH + 0.16)
    o.parent = cap


def light(at, target, size, power, color=(1, 1, 1)):
    d = bpy.data.lights.new('area', 'AREA')
    d.shape, d.size, d.energy, d.color = 'DISK', size, power, color
    o = bpy.data.objects.new('area', d)
    bpy.context.collection.objects.link(o)
    o.location = at
    aim(o, target)


def aim(o, target):
    o.rotation_euler = (Vector(target) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()


def camera(at, target, scale=None, lens=None):
    d = bpy.data.cameras.new('cam')
    if scale:
        d.type, d.ortho_scale = 'ORTHO', scale
    else:
        d.lens = lens
    d.clip_end = 2000
    o = bpy.data.objects.new('cam', d)
    bpy.context.collection.objects.link(o)
    o.location = at
    aim(o, target)
    bpy.context.scene.camera = o


def render(width, height, transparent):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising = 'GPU', SAMPLES, True
    s.render.resolution_x, s.render.resolution_y, s.render.film_transparent = width, height, transparent
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    s.render.filepath = OUT
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
world = bpy.data.worlds.new('world')
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = rgb('#DAD6FF')
world.node_tree.nodes['Background'].inputs[1].default_value = 0.55

if SCENE == 'icon':
    cap = keycap('hero', VIOLET)
    face(cap)
    beret(cap)
    light((-32, -16, 48), (0, 0, 8), 26, 26000)
    light((38, 10, 30), (0, 0, 8), 16, 9000, (1.0, 0.86, 0.75))
    light((0, -45, 14), (0, 0, 6), 30, 6000)
    camera((-0.45, -38, 116), (-0.45, 1.95, 6.0), scale=24.9)
    render(WIDTH, WIDTH, True)

if SCENE == 'row':
    # The O of the name is the key that got a face.
    pitch = 19.4
    for i, letter in enumerate('PERSONIFY'):
        at = ((i - 4) * pitch, 0, 0)
        if letter == 'O':
            cap = keycap('hero', VIOLET, (at[0], 0, 2.2))
            face(cap)
            beret(cap)
        else:
            legend(keycap('key', CREAM, at), letter)
    size = 2000
    mesh('ground', [(-size, -size, 0), (size, -size, 0), (size, size, 0), (-size, size, 0)], [(0, 1, 2, 3)], material('ground', GROUND, 0.6))
    light((-90, -50, 130), (0, 0, 5), 70, 260000)
    light((110, 60, 80), (0, 0, 5), 50, 90000, (1.0, 0.86, 0.75))
    light((0, -140, 50), (0, 0, 5), 90, 60000)
    aspect = float(args[6]) if len(args) > 6 else 2
    camera((0, -190, 400), (0, float(args[7]) if len(args) > 7 else 0, 5), lens=36 / (2 * math.tan(math.atan(100 / 443))))
    render(WIDTH, round(WIDTH / aspect), False)

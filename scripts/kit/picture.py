"""Draws every part in public/kit, read back from the finished files, next to a figure 1.7 m tall."""
import math
from pathlib import Path

import bpy
from mathutils import Euler, Vector

from shape import FIXED, Shape, linear

ROW = 27.0
GAP = 0.7
FIGURE = 1.7


def show_material():
    """Colors as the map will show them: the paint where `_kind` is 1."""
    material = bpy.data.materials.new('show')
    # Like the map, which doesn't draw the back of a face.
    material.use_backface_culling = True
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = nodes['Principled BSDF']
    surface.inputs['Roughness'].default_value = 0.75
    color, kind, paint, mix = (nodes.new(n) for n in ('ShaderNodeVertexColor', 'ShaderNodeAttribute', 'ShaderNodeObjectInfo', 'ShaderNodeMix'))
    is_paint = nodes.new('ShaderNodeMath')
    is_paint.operation = 'COMPARE'
    is_paint.inputs[1].default_value, is_paint.inputs[2].default_value = 1, 0.5
    kind.attribute_name = '_KIND'
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    links.new(kind.outputs['Fac'], is_paint.inputs[0])
    links.new(is_paint.outputs[0], mix.inputs['Factor'])
    links.new(color.outputs['Color'], mix.inputs[6])
    links.new(paint.outputs['Color'], mix.inputs[7])
    links.new(mix.outputs[2], surface.inputs['Base Color'])
    return material


def plain(name, hex_color):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*linear(hex_color), 1)
    material.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
    return material


def figure(material):
    s = Shape()
    look = (FIXED, '#c4553b')
    s.turned(0, 0.25, [(0.09, 0), (0.12, 0.5), (0.16, 0.9), (0.2, 1.3), (0.17, 1.42), (0.06, 1.46)], 14, look)
    s.turned(0, 0.25, [(0.05, 1.44), (0.1, 1.52), (0.105, 1.6), (0.07, 1.68), (0.02, FIGURE)], 14, look)
    thing = s.build('figure', material)
    thing.data.materials[0] = material
    return thing


def label(text, x, up, material):
    curve = bpy.data.curves.new(text, 'FONT')
    curve.body, curve.size = text, 0.27
    curve.materials.append(material)
    thing = bpy.data.objects.new(text, curve)
    thing.location, thing.rotation_euler = (x, -0.62, up), (math.pi / 2, 0, 0)
    thing.visible_shadow = False
    bpy.context.scene.collection.objects.link(thing)


def extent(thing):
    corners = [thing.matrix_world @ Vector(c) for c in thing.bound_box]
    return min(c.x for c in corners), max(c.x for c in corners), min(c.z for c in corners), max(c.z for c in corners)


def draw(folder: Path, to: Path, paints):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    shown, person, ink = show_material(), plain('person', '#c4553b'), plain('ink', '#222222')

    cells = []
    for path in sorted(folder.glob('*.glb'), key=lambda p: list(paints).index(p.stem)):
        before = set(scene.objects)
        bpy.ops.import_scene.gltf(filepath=str(path))
        things = {t.name: t for t in scene.objects if t not in before and t.type == 'MESH'}
        for name in things:
            things[name].color = (*linear(paints[path.stem]), 1)
            things[name].data.materials.clear()
            things[name].data.materials.append(shown)
        for kind in dict.fromkeys(n.split('/')[1] for n in things):
            cells.append((path.stem, kind, [things[f'{path.stem}/{kind}/{version}'] for version in ('detailed', 'simple')]))

    bpy.context.view_layer.update()
    rows, x = [[]], 0.0
    for part, kind, pair in cells:
        sizes = [extent(t) for t in pair]
        width = 0.8 + sum(b - a for a, b, *_ in sizes) + GAP * 2.5
        width = max(width, 3.4)
        if rows[-1] and x + width > ROW:
            rows.append([])
            x = 0.0
        rows[-1].append((x, part, kind, pair, sizes))
        x += width

    up, bottoms = 0.0, []
    for row in reversed(rows):
        for x, part, kind, pair, sizes in row:
            someone = figure(person)
            someone.location = (x + 0.3, 0, up)
            at = x + 0.8
            for thing, (a, b, low, _high) in zip(pair, sizes):
                thing.location.x += at - a
                thing.location.z += up - low
                at += b - a + GAP
            label(f'{part}, {kind}', x, up - 0.36, ink)
        bottoms.append(up)
        up += max(2.0, *(high - low for *_, sizes in row for *_, low, high in sizes)) + 0.95

    wall = plain('wall', '#b9b2a5')
    for name, size, place in (('wall', (ROW + 6, 0.1, up + 6), (ROW / 2, 0.05, up / 2 - 0.5)), *((f'shelf{i}', (ROW + 6, 0.6, 0.06), (ROW / 2, -0.3, b - 0.03)) for i, b in enumerate(bottoms))):
        bpy.ops.mesh.primitive_cube_add(size=1, location=place)
        thing = bpy.context.object
        thing.name, thing.scale = name, size
        thing.data.materials.append(wall)

    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 3.2, math.radians(1)
    sun.rotation_euler = Euler((math.radians(48), 0, math.radians(38)))
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new('sky')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.85, 1, 1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.55

    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.type, camera.data.ortho_scale = 'ORTHO', ROW + 1.2
    camera.rotation_euler = Euler((math.radians(82), 0, math.radians(-9)))
    middle = Vector((ROW / 2, -0.3, up / 2 - 0.55))
    camera.location = middle + camera.rotation_euler.to_matrix() @ Vector((0, 0, 60))
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = 3200
    scene.render.resolution_y = round(3200 * (up + 0.5) / (ROW + 1.2))
    scene.render.image_settings.file_format, scene.render.image_settings.quality = 'JPEG', 88
    to.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(to)
    bpy.ops.render.render(write_still=True)

"""Builds one mesh out of simple solids.

Everything is written as (x, up, out) in meters: x along the wall, out away from it. The wall is at out = 0.
"""
import math

import bmesh
import bpy

SHARP = math.radians(35)

# What a surface is made of: a fixed color, the color the building is painted in, or glass.
FIXED, PAINT, GLASS = 0, 1, 2


def linear(hex_color):
    def channel(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(channel(int(hex_color[i:i + 2], 16)) for i in (1, 3, 5))


def straight(x, up, out):
    return x, up, out


def circle(x, up, r, steps):
    return [(x + r * math.cos(i * math.tau / steps), up + r * math.sin(i * math.tau / steps)) for i in range(steps)]


def link(x, low, high, half, steps):
    """A long ring with round ends."""
    top = [(x + half * math.cos(i * math.pi / steps), high - half + half * math.sin(i * math.pi / steps)) for i in range(steps + 1)]
    return top + [(2 * x - a, low + high - b) for a, b in top]


def in_order(work):
    """The same shape with its corners and faces sorted. Bevel leaves them in a different order on every run."""
    def spot(v):
        return tuple(round(c, 5) for c in v.co)
    # Corners of touching pieces can share a spot, so their neighbors decide.
    corners = sorted(work.verts, key=lambda v: (spot(v), sorted(spot(e.other_vert(v)) for e in v.link_edges)))
    place = {v: i for i, v in enumerate(corners)}
    old = work.faces.layers.int['soft']
    faces = []
    for face in work.faces:
        ring = [place[v] for v in face.verts]
        first = ring.index(min(ring))
        faces.append((ring[first:] + ring[:first], face.material_index, face[old]))
    result = bmesh.new()
    points = [result.verts.new(v.co) for v in corners]
    soft = result.faces.layers.int.new('soft')
    for ring, look, is_soft in sorted(faces):
        face = result.faces.new([points[i] for i in ring])
        face.material_index = look
        face[soft] = is_soft
    result.normal_update()
    work.free()
    return result


class Shape:
    def __init__(self, bevel=0.0):
        self.bevel = bevel
        self.points, self.faces, self.looks, self.soft, self.palette = [], [], [], [], []
        self.place = straight

    def add(self, points, faces, look, soft=False):
        if look not in self.palette:
            self.palette.append(look)
        start = len(self.points)
        self.points += [self.place(*p) for p in points]
        for face in faces:
            self.faces.append([start + i for i in face])
            self.looks.append(self.palette.index(look))
            self.soft.append(soft)

    def prism(self, outline, to_point, a, b, look):
        n = len(outline)
        points = [to_point(p, a) for p in outline] + [to_point(p, b) for p in outline]
        sides = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        self.add(points, [list(range(n)), list(range(n, 2 * n)), *sides], look)

    def box(self, x0, x1, up0, up1, out0, out1, look):
        self.prism([(x0, up0), (x1, up0), (x1, up1), (x0, up1)], lambda p, o: (p[0], p[1], o), out0, out1, look)

    def along_x(self, outline, x0, x1, look):
        """`outline` is (out, up), as seen from the side."""
        self.prism(outline, lambda p, x: (x, p[1], p[0]), x0, x1, look)

    def along_out(self, outline, out0, out1, look):
        """`outline` is (x, up), as seen from the front."""
        self.prism(outline, lambda p, o: (p[0], p[1], o), out0, out1, look)

    def along_up(self, outline, up0, up1, look):
        """`outline` is (x, out), as seen from above."""
        self.prism(outline, lambda p, u: (p[0], u, p[1]), up0, up1, look)

    def turned(self, x, out, profile, sides, look):
        """`profile` is (radius, up), from the bottom."""
        points = [(x + r * math.cos(i * math.tau / sides), up, out + r * math.sin(i * math.tau / sides)) for r, up in profile for i in range(sides)]
        faces = [[k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i]
                 for k in range(len(profile) - 1) for i in range(sides)]
        last = (len(profile) - 1) * sides
        self.add(points, [list(range(sides)), [last + i for i in range(sides)], *faces], look)

    def wire(self, ring, out, r, look, sides=4):
        """A closed wire through the (x, up) points of `ring`."""
        n, points = len(ring), []
        for i, (x, up) in enumerate(ring):
            (ax, au), (bx, bu) = ring[i - 1], ring[(i + 1) % n]
            size = math.hypot(bx - ax, bu - au)
            nx, nu = (bu - au) / size, -(bx - ax) / size
            for k in range(sides):
                c, s = r * math.cos(k * math.tau / sides), r * math.sin(k * math.tau / sides)
                points.append((x + nx * c, up + nu * c, out + s))
        faces = [[i * sides + k, i * sides + (k + 1) % sides, (i + 1) % n * sides + (k + 1) % sides, (i + 1) % n * sides + k]
                 for i in range(n) for k in range(sides)]
        self.add(points, faces, look, soft=True)

    def build(self, name, material):
        """One object with one material. `_kind` tells the map which surfaces to paint, and which are glass."""
        mesh = bpy.data.meshes.new(name)
        # Blender's own axes: z is up, and the front looks toward -y.
        mesh.from_pydata([(x, -out, up) for x, up, out in self.points], [], self.faces)
        for polygon, look in zip(mesh.polygons, self.looks):
            polygon.material_index = look
        work = bmesh.new()
        work.from_mesh(mesh)
        work.faces.ensure_lookup_table()
        soft = work.faces.layers.int.new('soft')
        for face, is_soft in zip(work.faces, self.soft):
            face[soft] = is_soft
        # Only closed solids have an outside. A loose face could end up looking backward, and the map would not draw it.
        if any(len(e.link_faces) != 2 for e in work.edges):
            raise ValueError(f'{name} has a piece with open edges')
        bmesh.ops.recalc_face_normals(work, faces=work.faces)
        if self.bevel:
            edges = [e for e in work.edges if len(e.link_faces) == 2 and not any(f[soft] for f in e.link_faces) and e.calc_face_angle(0) > SHARP]
            bmesh.ops.bevel(work, geom=edges, offset=self.bevel, segments=1, profile=0.5, affect='EDGES', clamp_overlap=True, material=-1)
            work = in_order(work)
        bmesh.ops.triangulate(work, faces=work.faces, quad_method='FIXED', ngon_method='EAR_CLIP')
        work = in_order(work)
        soft = work.faces.layers.int['soft']
        for face in work.faces:
            face.smooth = True
        for edge in work.edges:
            edge.smooth = len(edge.link_faces) == 2 and (all(f[soft] for f in edge.link_faces) or edge.calc_face_angle(0) < SHARP)
        work.faces.layers.int.remove(soft)
        work.to_mesh(mesh)
        work.free()

        looks = [0] * len(mesh.polygons)
        mesh.polygons.foreach_get('material_index', looks)
        color = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        kind = mesh.attributes.new('_KIND', 'FLOAT', 'CORNER')
        for polygon, look in zip(mesh.polygons, looks):
            what, hex_color = self.palette[look]
            for corner in polygon.loop_indices:
                color.data[corner].color = (*linear(hex_color), 1)
                kind.data[corner].value = what
            polygon.material_index = 0
        mesh.materials.append(material)
        thing = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(thing)
        return thing

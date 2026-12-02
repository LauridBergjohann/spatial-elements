"""Offline millimetre-scale part finishing. Run with Blender 4.5 LTS, not at runtime."""
import bpy
import bmesh
import json
import math
import sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

input_path, output_path = sys.argv[sys.argv.index('--') + 1:]
with open(input_path, encoding='utf8') as stream:
    parts = json.load(stream)
# A short-range contact bake, not global lighting: only opaque neighbouring
# parts can shade a mould edge. Flat faces and exposed bevels stay unchanged.
occluder_vertices, occluder_faces, occluder_parts = [], [], []
for part_index, part in enumerate(parts):
    if part.get('transparent', False):
        continue
    base = len(occluder_vertices)
    positions = part['positions']
    for i in range(0, len(positions), 3):
        occluder_vertices.append(tuple(part['center'][axis] +
            (positions[i + axis] - part['center'][axis]) * part['scale'][axis] for axis in range(3)))
    for i in range(0, len(positions) // 3, 3):
        occluder_faces.append((base + i, base + i + 1, base + i + 2))
        occluder_parts.append(part_index)
occluders = BVHTree.FromPolygons(occluder_vertices, occluder_faces, all_triangles=True) if occluder_faces else None
directions = []
for i in range(24):
    radius = math.sqrt((i + 0.5) / 24)
    angle = i * math.pi * (3 - math.sqrt(5))
    directions.append(Vector((radius * math.cos(angle), radius * math.sin(angle), math.sqrt(1 - radius * radius))))

def contact_visibility(point, normal, part_index):
    if occluders is None:
        return 1.0
    tangent = normal.cross(Vector((0, 0, 1)) if abs(normal.z) < 0.9 else Vector((0, 1, 0))).normalized()
    bitangent = normal.cross(tangent)
    origin = point + normal * 0.003
    blocked = 0
    for sample in directions:
        direction = tangent * sample.x + bitangent * sample.y + normal * sample.z
        ray_origin, travelled = origin, 0.0
        for _ in range(8):
            hit, _, face, distance = occluders.ray_cast(ray_origin, direction, 0.4 - travelled)
            if face is None:
                break
            travelled += distance
            if occluder_parts[face] != part_index:
                blocked += max(0, 1 - travelled / 0.4) ** 0.5
                break
            # The acceleration structure uses pre-bevel shells. Start points
            # can sit just inside their own shell; only neighbours cast this AO.
            travelled += 0.001
            if travelled >= 0.4:
                break
            ray_origin = hit + direction * 0.001
    return max(0.06, (1 - blocked / len(directions)) ** 5)

report = []
for part_index, part in enumerate(parts):
    positions = part['positions']
    normals = part['normals']
    vertices = [positions[i:i+3] for i in range(0, len(positions), 3)]
    mesh = bpy.data.meshes.new('part')
    mesh.from_pydata(vertices, [], [tuple(range(i, i+3)) for i in range(0, len(vertices), 3)])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    authored = bm.loops.layers.float_vector.new('authored_normal')
    for face in bm.faces:
        for loop in face.loops:
            i = loop.vert.index * 3
            loop[authored] = Vector(normals[i:i+3])
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0001)
    # Dissolve triangulation before beveling: internal diagonals are not mould edges.
    bmesh.ops.dissolve_limit(bm, angle_limit=0.0001, verts=list(bm.verts), edges=list(bm.edges), use_dissolve_boundaries=False)
    bm.normal_update()
    # Small per-part clearance prevents nominally touching shells from z-fighting.
    # The centre and scale are shared by all material groups of this physical part.
    for vertex in bm.verts:
        for axis in range(3):
            vertex.co[axis] = part['center'][axis] + (vertex.co[axis] - part['center'][axis]) * part['scale'][axis]
    bm.normal_update()
    for edge in bm.edges:
        if edge.is_manifold:
            edge.smooth = edge.calc_face_angle() < math.radians(30)
    loop_normals = []
    for face in bm.faces:
        face.smooth = True
        for loop in face.loops:
            normal = loop[authored]
            loop_normals.append(tuple(normal.normalized() if normal.length else face.normal))
    bm.to_mesh(mesh)
    bm.free()
    mesh.normals_split_custom_set(loop_normals)
    # Give generated bevel polygons an explicit marker, without changing
    # source material boundaries or shading normals.
    mesh.materials.append(bpy.data.materials.get('face') or bpy.data.materials.new('face'))
    mesh.materials.append(bpy.data.materials.get('bevel') or bpy.data.materials.new('bevel'))
    obj = bpy.data.objects.new('part', mesh)
    bpy.context.collection.objects.link(obj)
    bevel = obj.modifiers.new('Mould edge radius', 'BEVEL')
    bevel.width = part['bevel']
    bevel.limit_method = 'ANGLE'
    bevel.angle_limit = math.radians(30)
    bevel.use_clamp_overlap = True
    bevel.harden_normals = True
    bevel.affect = 'EDGES'
    bevel.material = 1
    # LDraw carries custom normals on curved slopes. After dissolving and
    # beveling, rebuild the split normals from actual face areas/strengths:
    # broad faces stay planar; only the narrow bevel strips blend normals.
    bevel.face_strength_mode = 'FSTR_ALL'
    weighted = obj.modifiers.new('Preserve broad face planes', 'WEIGHTED_NORMAL')
    weighted.mode = 'FACE_AREA'
    weighted.weight = 100
    weighted.keep_sharp = True
    weighted.use_face_influence = True
    lods = {}
    for lod, segments in [('low', 1), ('high', 3)]:
        bevel.segments = segments
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        result = evaluated.to_mesh()
        result.calc_loop_triangles()
        out_positions, out_normals, out_occlusion = [], [], []
        for triangle in result.loop_triangles:
            visibility = 1.0
            if triangle.material_index == 1 and not part.get('transparent', False):
                centre = sum((result.vertices[v].co for v in triangle.vertices), Vector()) / 3
                visibility = contact_visibility(centre, triangle.normal, part_index)
            for loop_index in triangle.loops:
                loop = result.loops[loop_index]
                out_positions.extend(result.vertices[loop.vertex_index].co)
                out_normals.extend(result.corner_normals[loop_index].vector)
                out_occlusion.append(visibility)
        lods[lod] = {'positions': out_positions, 'normals': out_normals, 'occlusion': out_occlusion}
        evaluated.to_mesh_clear()
    report.append(lods)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
with open(output_path, 'w', encoding='utf8') as stream:
    json.dump(report, stream, separators=(',', ':'))
print(f'Finished {len(parts)} material groups with geometric bevels')

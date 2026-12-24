"""Offline millimetre-scale part finishing. Run with Blender 4.5 LTS, not at runtime."""
import array
import struct
import os
import tempfile
import subprocess
import shutil
from concurrent.futures import ThreadPoolExecutor
import bpy
import bmesh
import json
import math
import sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

input_path, output_path, *limit = sys.argv[sys.argv.index('--') + 1:]
with open(input_path, encoding='utf8') as stream:
    parts = json.load(stream)
# Bake independent ranges in background Blender processes. Only neighbouring
# parts can cast a 0.4 mm contact ray. Include those shells in each local BVH,
# but write each surface once, in source order.
def bake_ranges(directory):
    bounds = []
    for part in parts:
        coords = [part['positions'][axis::3] for axis in range(3)]
        bounds.append([(min(values), max(values)) for values in coords])

    def bake(start):
        end = min(start + 64, len(parts))
        block = parts[start:end]
        for j, candidate in enumerate(bounds):
            if start <= j < end or parts[j]['transparent']:
                continue
            if any(all(a[0] <= b[1] + 0.5 and b[0] <= a[1] + 0.5
                       for a, b in zip(candidate, box)) for box in bounds[start:end]):
                block.append({**parts[j], 'normals': []})
        source = os.path.join(directory, f'{start}.json')
        target = os.path.join(directory, f'{start}.bin')
        with open(source, 'w', encoding='utf8') as stream:
            json.dump(block, stream, separators=(',', ':'))
        subprocess.run([bpy.app.binary_path, '--background', '--factory-startup', '--threads', '1',
                        '--python-exit-code', '1', '--python', __file__, '--', source, target,
                        str(end - start)], check=True, stdout=subprocess.DEVNULL,
                       creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        os.unlink(source)
        print(f'Finished groups {start + 1} to {end} of {len(parts)}', flush=True)
        return target

    with ThreadPoolExecutor(max_workers=min(5, os.cpu_count() or 1)) as workers:
        with open(output_path, 'wb') as output:
            for path in workers.map(bake, range(0, len(parts), 64)):
                with open(path, 'rb') as stream:
                    shutil.copyfileobj(stream, output)

def bake_surfaces():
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

    # Streaming float32 avoids multi-gigabyte JSON documents for large builds.
    del occluder_vertices, occluder_faces
    output = open(output_path, 'wb')
    for part_index, part in enumerate(parts):
        if limit and part_index >= int(limit[0]):
            break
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
        if part_index % 100 == 0:
            print(f"Finishing {part_index}/{len(parts)}", flush=True)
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
            output.write(struct.pack('<I', len(out_occlusion)))
            for values in (out_positions, out_normals, out_occlusion):
                array.array('f', values).tofile(output)
            evaluated.to_mesh_clear()
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(mesh)
    output.close()
    print(f'Finished {len(parts)} material groups with geometric bevels')

if not limit and len(parts) > 200:
    with tempfile.TemporaryDirectory(dir=os.path.dirname(output_path)) as directory:
        bake_ranges(directory)
else:
    bake_surfaces()

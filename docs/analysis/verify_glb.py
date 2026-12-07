# verify_glb.py — 在 Blender 内导入网站导出的 GLB，验证实例化拼豆模型可被 Blender 读取。
# 运行: blender.exe -b --python docs/analysis/verify_glb.py -- docs/analysis/sample_beads.glb
import bpy, sys

path = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)

objs = list(bpy.data.objects)
print("OBJECTS", len(objs))
mesh_verts = 0
mesh_count = 0
first_attrs = None
for o in objs:
    if o.type == 'MESH':
        me = o.data
        mesh_verts += len(me.vertices)
        mesh_count += 1
        if first_attrs is None:
            first_attrs = [a.name for a in me.attributes]
    else:
        print("OBJ", o.name, o.type, "children", len(o.children))
print("MESH_COUNT", mesh_count)
print("FIRST_MESH_ATTRS", first_attrs)
print("TOTAL_MESH_VERTS", mesh_verts)
print("MATERIALS", [m.name for m in bpy.data.materials])
print("VERIFY_OK" if mesh_verts > 0 else "VERIFY_EMPTY")
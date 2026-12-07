"""1) Render reference views of 拼豆.blend. 2) Export ground-truth bead colors/positions + raw image pixels for cross-validating the JS port."""
import bpy, json, struct, os
import numpy as np

OUT = r"C:\Users\d00944037\workspace\PerlerBeads\docs\analysis"
scene = bpy.context.scene

# ---------- 1. reference renders (original settings) ----------
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.filepath = os.path.join(OUT, "reference_camera.png")
bpy.ops.render.render(write_still=True)
print("saved reference_camera.png")

# top-down ortho view of the whole grid
obj = bpy.data.objects["平面"]
ng = obj.modifiers["几何节点"].node_group
density_node = next(n for n in ng.nodes if n.bl_idname == 'ShaderNodeValue')
density = density_node.outputs[0].default_value
img_node = next(n for n in ng.nodes if n.label == '原图')
iw, ih = img_node.image.size
aspect = ih / iw
size_x = density
size_y = density * aspect

cam = bpy.data.objects["Camera"]
cam.data.type = 'ORTHO'
cam.data.sensor_fit = 'HORIZONTAL'
cam.data.ortho_scale = size_x * 1.04
cam.location = (0, 0, 40)
cam.rotation_euler = (0, 0, 0)
scene.render.resolution_x = 900
scene.render.resolution_y = int(900 * aspect)
scene.render.filepath = os.path.join(OUT, "reference_top.png")
bpy.ops.render.render(write_still=True)
print("saved reference_top.png")

# ---------- 2. ground truth ----------
# small density so realized mesh is manageable
density_node.outputs[0].default_value = 2.0
# Non-Color so node-sampled values equal raw stored pixel values (sRGB-encoded bytes / 255)
for n in ng.nodes:
    if n.bl_idname == 'GeometryNodeInputImage':
        n.image.colorspace_settings.name = 'Non-Color'

store = next(n for n in ng.nodes if n.bl_idname == 'GeometryNodeStoreNamedAttribute')
setmat = next(n for n in ng.nodes if n.bl_idname == 'GeometryNodeSetMaterial')
realize = ng.nodes.new('GeometryNodeRealizeInstances')
# rewire store -> realize -> setmat
for l in list(ng.links):
    if l.from_node == store and l.to_node == setmat:
        ng.links.remove(l)
ng.links.new(store.outputs['Geometry'], realize.inputs['Geometry'])
ng.links.new(realize.outputs['Geometry'], setmat.inputs['Geometry'])

dep = bpy.context.evaluated_depsgraph_get()
ev = obj.evaluated_get(dep)
me = ev.to_mesh()
attr = me.attributes.get("color")
print("realized verts:", len(me.vertices), "attr domain:", attr.domain if attr else None)

verts = np.empty(len(me.vertices) * 3, dtype=np.float32)
me.vertices.foreach_get("co", verts)
verts = verts.reshape(-1, 3)
cols = np.empty(len(attr.data) * 4, dtype=np.float32)
attr.data.foreach_get("color", cols)
cols = cols.reshape(-1, 4)
# one record per bead instance (64 verts each, same color); keep first vert of each instance
n_beads = len(me.vertices) // 64
beads = []
for i in range(n_beads):
    p = verts[i * 64]
    c = cols[i * 64]
    beads.append({"x": float(p[0]), "y": float(p[1]), "rgba": [float(v) for v in c]})
with open(os.path.join(OUT, "truth_beads.json"), "w") as f:
    json.dump({"density": 2.0, "aspect": aspect, "beads": beads}, f)
print("truth beads:", len(beads))
ev.to_mesh_clear()

# raw pixels of both images (bottom-up rows, RGBA float = stored byte values / 255)
for label, fname in [("original", "truth_original"), ("silhouette", "truth_silhouette")]:
    n = next(n for n in ng.nodes if n.label == ('原图' if label == "original" else '剪影'))
    img = n.image
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px.tofile(os.path.join(OUT, fname + ".raw"))
    with open(os.path.join(OUT, fname + ".json"), "w") as f:
        json.dump({"width": w, "height": h}, f)
    print("exported", fname, w, h)

print("DONE")
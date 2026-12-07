"""Dump structure of 拼豆.blend: objects, modifiers, geometry node trees, materials, images."""
import bpy
import sys

def dump_node_tree(nt, indent=0):
    pad = "  " * indent
    print(f"{pad}NODE TREE: {nt.name} ({nt.bl_idname})")
    # interface (inputs/outputs)
    if hasattr(nt, "interface"):
        for item in nt.interface.items_tree:
            if item.item_type == 'SOCKET':
                extra = ""
                if hasattr(item, "default_value"):
                    try:
                        extra = f" default={item.default_value}"
                    except Exception:
                        pass
                if hasattr(item, "min_value"):
                    extra += f" min={item.min_value} max={item.max_value}"
                print(f"{pad}  {item.in_out}: {item.name} ({item.socket_type}){extra}")
    for node in nt.nodes:
        print(f"{pad}  NODE: {node.name} type={node.bl_idname} label='{node.label}' mute={node.mute}")
        if node.bl_idname == 'GeometryNodeGroup' and node.node_tree:
            print(f"{pad}    -> group: {node.node_tree.name}")
        if node.bl_idname == 'ShaderNodeValue':
            print(f"{pad}    value={node.outputs[0].default_value}")
        if node.bl_idname == 'ShaderNodeValToRGB':
            cr = node.color_ramp
            print(f"{pad}    ramp interpolation={cr.interpolation}")
            for el in cr.elements:
                print(f"{pad}    stop pos={el.position} color={list(el.color)}")
        if hasattr(node, "operation"):
            print(f"{pad}    operation={node.operation}")
        if hasattr(node, "data_type"):
            print(f"{pad}    data_type={node.data_type}")
        if hasattr(node, "mode"):
            print(f"{pad}    mode={node.mode}")
        if hasattr(node, "domain"):
            print(f"{pad}    domain={node.domain}")
        if hasattr(node, "blend_type"):
            print(f"{pad}    blend_type={node.blend_type}")
        if hasattr(node, "image") and node.image:
            print(f"{pad}    image={node.image.name} path={node.image.filepath}")
        if hasattr(node, "interpolation"):
            print(f"{pad}    interpolation={node.interpolation}")
        if hasattr(node, "distribution_method"):
            print(f"{pad}    distribution={node.distribution_method}")
        for inp in node.inputs:
            val = ""
            if not inp.links and hasattr(inp, "default_value"):
                try:
                    v = inp.default_value
                    if hasattr(v, "__len__"):
                        val = f" = {list(v)}"
                    else:
                        val = f" = {v}"
                except Exception:
                    pass
            linked = ""
            if inp.links:
                linked = " <- " + ",".join(f"{l.from_node.name}.{l.from_socket.name}" for l in inp.links)
            print(f"{pad}    IN  {inp.name} ({inp.type}){val}{linked}")
        for out in node.outputs:
            if out.links:
                targets = ",".join(f"{l.to_node.name}.{l.to_socket.name}" for l in out.links)
                print(f"{pad}    OUT {out.name} -> {targets}")

print("=" * 70)
print("SCENE:", bpy.context.scene.name)
print("=" * 70)

print("\n### IMAGES ###")
for img in bpy.data.images:
    print(f"IMAGE: {img.name} size={img.size[:]} path={img.filepath} source={img.source} colorspace={img.colorspace_settings.name}")

print("\n### OBJECTS ###")
for obj in bpy.data.objects:
    print(f"\nOBJECT: {obj.name} type={obj.type} location={list(obj.location)} scale={list(obj.scale)}")
    if obj.type == 'MESH':
        print(f"  mesh: {obj.data.name} verts={len(obj.data.vertices)} dims={list(obj.dimensions)}")
        xs = [v.co.x for v in obj.data.vertices]; ys = [v.co.y for v in obj.data.vertices]; zs = [v.co.z for v in obj.data.vertices]
        if xs:
            print(f"  local bbox: x[{min(xs):.4f},{max(xs):.4f}] y[{min(ys):.4f},{max(ys):.4f}] z[{min(zs):.4f},{max(zs):.4f}]")
        print(f"  modifiers: {[m.name for m in obj.modifiers]}")
        for m in obj.modifiers:
            if m.type == 'NODES' and m.node_group:
                dump_node_tree(m.node_group, indent=2)
    if obj.type == 'CAMERA':
        print(f"  camera: type={obj.data.type} lens={obj.data.lens} ortho_scale={obj.data.ortho_scale} clip={obj.data.clip_start}-{obj.data.clip_end}")
        print(f"  rotation_euler={list(obj.rotation_euler)}")
    if obj.type == 'LIGHT':
        print(f"  light: type={obj.data.type} energy={obj.data.energy} color={list(obj.data.color)} size={getattr(obj.data, 'size', None)}")
    for mod in obj.modifiers:
        print(f"  MODIFIER: {mod.name} type={mod.type}")
        if mod.type == 'NODES' and mod.node_group:
            dump_node_tree(mod.node_group, indent=2)

print("\n### ALL GEOMETRY NODE GROUPS ###")
for ng in bpy.data.node_groups:
    dump_node_tree(ng)

print("\n### MATERIALS ###")
for mat in bpy.data.materials:
    print(f"\nMATERIAL: {mat.name}")
    if mat.use_nodes:
        for node in mat.node_tree.nodes:
            print(f"  NODE: {node.name} type={node.bl_idname}")
            if hasattr(node, "image") and node.image:
                print(f"    image={node.image.name}")
            if hasattr(node, "operation"):
                print(f"    operation={node.operation}")
            if hasattr(node, "blend_type"):
                print(f"    blend_type={node.blend_type}")
            for inp in node.inputs:
                val = ""
                if not inp.links and hasattr(inp, "default_value"):
                    try:
                        v = inp.default_value
                        val = f" = {list(v) if hasattr(v, '__len__') else v}"
                    except Exception:
                        pass
                linked = ""
                if inp.links:
                    linked = " <- " + ",".join(f"{l.from_node.name}.{l.from_socket.name}" for l in inp.links)
                print(f"    IN {inp.name}{val}{linked}")
            for out in node.outputs:
                if out.links:
                    print(f"    OUT {out.name} -> " + ",".join(f"{l.to_node.name}.{l.to_socket.name}" for l in out.links))

print("\n### WORLD ###")
w = bpy.context.scene.world
if w and w.use_nodes:
    for node in w.node_tree.nodes:
        print(f"  NODE: {node.name} type={node.bl_idname}")
        for inp in node.inputs:
            if not inp.links and hasattr(inp, "default_value"):
                try:
                    v = inp.default_value
                    print(f"    IN {inp.name} = {list(v) if hasattr(v, '__len__') else v}")
                except Exception:
                    pass

print("\n### RENDER SETTINGS ###")
r = bpy.context.scene.render
print(f"engine={r.engine} res={r.resolution_x}x{r.resolution_y} film_transparent={r.film_transparent}")
print(f"view_transform={bpy.context.scene.view_settings.view_transform} look={bpy.context.scene.view_settings.look}")
print("\nDONE")
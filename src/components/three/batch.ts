import { DynamicDrawUsage, Group, InstancedMesh, Mesh, MeshStandardMaterial, Scene } from 'three'

type ColoredMesh = Mesh<Mesh['geometry'], MeshStandardMaterial>

// Preserve material identity, geometry, transforms and shadow flags for static
// opaque meshes. Instances replace only an otherwise identical draw submission.
export function batchStatic(parent: Group) {
  const groups = new Map<string, Mesh[]>()
  for (const child of parent.children) {
    if (!(child instanceof Mesh) || child instanceof InstancedMesh || Array.isArray(child.material) || child.material.transparent) continue
    const key = `${child.geometry.id}:${child.material.id}:${child.castShadow}:${child.receiveShadow}:${child.visible}:${child.layers.mask}:${child.renderOrder}:${child.frustumCulled}`
    const group = groups.get(key)
    if (group) group.push(child)
    else groups.set(key, [child])
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const first = group[0]
    const mesh = new InstancedMesh(first.geometry, first.material, group.length)
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow
    mesh.visible=first.visible;mesh.layers.mask=first.layers.mask;mesh.renderOrder=first.renderOrder;mesh.frustumCulled=first.frustumCulled
    group.forEach((part, i) => {
      part.updateMatrix(); mesh.setMatrixAt(i, part.matrix); parent.remove(part)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere(); parent.add(mesh)
  }
}

// The procedural rig uses opaque, untextured MeshStandardMaterial parts that
// vary only in color, roughness and shadow flags. A white material plus a
// per-instance linear color reproduces the original material tint. Keep the
// source transforms off-scene; visible rig parts are compacted into fixed slots.
export function batchAthletes(scene: Scene, roots: Group[]) {
  const groups = new Map<string, { root: Group; part: ColoredMesh }[]>()
  for (const root of roots) {
    for (const object of root.children) {
      if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial) || object.material.transparent || object.material.map) throw new Error('Incompatible athlete mesh')
      const part = object as ColoredMesh
      const signature=JSON.stringify(part.material.toJSON(),(key,value)=>key==='uuid'||key==='name'||key==='metadata'||key==='color'?undefined:value)
      const key = `${part.geometry.id}:${signature}:${part.castShadow}:${part.receiveShadow}:${part.layers.mask}:${part.renderOrder}`
      const list = groups.get(key)
      const entry = {root, part}
      if (list) list.push(entry)
      else groups.set(key, [entry])
    }
    scene.remove(root)
  }
  const batches = [...groups.values()].map(parts => {
    const first = parts[0].part
    const material = first.material.clone(); material.color.set(0xffffff)
    const mesh = new InstancedMesh(first.geometry, material, parts.length)
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow
    mesh.layers.mask=first.layers.mask;mesh.renderOrder=first.renderOrder
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    for (let i = 0; i < parts.length; i++) mesh.setColorAt(i, parts[i].part.material.color)
    mesh.instanceColor!.setUsage(DynamicDrawUsage)
    // The batch spans the whole court. Dynamic bounds would require scanning
    // every instance every frame, so keep the small set of batches uncullable.
    mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh)
    return {mesh, parts}
  })
  return function sync() {
    for (const {mesh, parts} of batches) {
      let count = 0
      let colorsChanged = false
      for (const {root, part} of parts) {
        if (!root.visible||!part.visible) continue
        part.updateMatrix(); mesh.setMatrixAt(count, part.matrix)
        const rgb = mesh.instanceColor!.array, i = count * 3, color = part.material.color
        if (rgb[i] !== Math.fround(color.r) || rgb[i + 1] !== Math.fround(color.g) || rgb[i + 2] !== Math.fround(color.b)) {
          mesh.setColorAt(count, color); colorsChanged = true
        }
        count++
      }
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = count > 0
      if (colorsChanged) mesh.instanceColor!.needsUpdate = true
    }
  }
}

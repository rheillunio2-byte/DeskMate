import * as THREE from "three";

export type V3 = [number, number, number];

const INK = 0x2b2342;

/**
 * Small toolkit for building toon-shaded, ink-outlined characters. Every toon material it creates is
 * tracked so the whole avatar can switch between 3D shading and a flat 2D look in one call.
 */
export function createBuilders() {
  const shaded = new THREE.DataTexture(new Uint8Array([110, 190, 235]), 3, 1, THREE.RedFormat);
  const flatTone = new THREE.DataTexture(new Uint8Array([235, 235, 235]), 3, 1, THREE.RedFormat);
  for (const texture of [shaded, flatTone]) {
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
  }

  const toonMaterials: THREE.MeshToonMaterial[] = [];
  const toon = (color: number, extra: THREE.MeshToonMaterialParameters = {}) => {
    const material = new THREE.MeshToonMaterial({ color, gradientMap: shaded, ...extra });
    toonMaterials.push(material);
    return material;
  };
  const flat = (color: number, extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const inkMaterial = flat(INK, { side: THREE.BackSide });

  const mesh = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D,
    position: V3,
    scale: V3 = [1, 1, 1],
    outline = 0.05
  ) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(position[0], position[1], position[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    parent.add(m);
    if (outline > 0) {
      const o = new THREE.Mesh(geometry, inkMaterial);
      o.scale.setScalar(1 + outline); // child, so it follows any animation of the parent
      m.add(o);
    }
    return m;
  };
  const ball = (r: number, material: THREE.Material, parent: THREE.Object3D, position: V3, scale?: V3, outline?: number) =>
    mesh(new THREE.SphereGeometry(r, 32, 24), material, parent, position, scale, outline);
  const capsule = (r: number, length: number, material: THREE.Material, parent: THREE.Object3D, position: V3, scale?: V3, outline?: number) =>
    mesh(new THREE.CapsuleGeometry(r, length, 6, 14), material, parent, position, scale, outline);
  const group = (parent: THREE.Object3D, position: V3 = [0, 0, 0]) => {
    const g = new THREE.Group();
    g.position.set(position[0], position[1], position[2]);
    parent.add(g);
    return g;
  };

  const setFlat = (isFlat: boolean) => {
    for (const material of toonMaterials) {
      material.gradientMap = isFlat ? flatTone : shaded;
      material.needsUpdate = true;
    }
  };
  const disposeTextures = () => {
    shaded.dispose();
    flatTone.dispose();
  };

  return { toon, flat, mesh, ball, capsule, group, setFlat, disposeTextures };
}

/** Frees geometries and materials of everything under `root`. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    }
  });
}

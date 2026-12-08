import * as THREE from "three";
import { defaultAppearance } from "../../../shared/appearance";
import type { Appearance } from "../../../shared/appearance";
import type { Avatar, AvatarFrame } from "./types";

const INK = 0x2b2342;
const SIT_DROP = 0.45; // how far the body lowers when sitting
type V3 = [number, number, number];

/**
 * The built-in original companion: a procedural chibi with no external assets. Every hair style and
 * accessory is built once and shown/hidden, so changing the look is instant and allocation-free.
 */
export function createProceduralChibi(initial: Appearance = defaultAppearance): Avatar {
  /* ---------- materials: soft 3-band toon shading + ink outlines ---------- */
  const gradient = new THREE.DataTexture(new Uint8Array([110, 190, 235]), 3, 1, THREE.RedFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;

  const flatGradient = new THREE.DataTexture(new Uint8Array([235, 235, 235]), 3, 1, THREE.RedFormat);
  flatGradient.minFilter = THREE.NearestFilter;
  flatGradient.magFilter = THREE.NearestFilter;
  flatGradient.needsUpdate = true;
  const toonMaterials: THREE.MeshToonMaterial[] = [];
  const toon = (color: number, extra: THREE.MeshToonMaterialParameters = {}) => {
    const material = new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...extra });
    toonMaterials.push(material);
    return material;
  };
  const isBoy = initial.character === "boy";
  const flat = (color: number, extra: THREE.MeshBasicMaterialParameters = {}) =>
    new THREE.MeshBasicMaterial({ color, ...extra });

  const skinMat = toon(0xffe1d3);
  const hairMat = toon(0x4b3f80);
  const hairCapMat = toon(0x4b3f80, { side: THREE.DoubleSide });
  const irisMat = toon(0x7f6fe0);
  const outfitMat = toon(0xa99aff);
  const skirtMat = toon(0x5d50ae);
  const accentMat = toon(0xff9fc0);
  const sockMat = toon(0xf6f2ff);
  const shoeMat = toon(0x3a3166);
  const darkMat = toon(0x3a3166);
  const inkMat = flat(INK, { side: THREE.BackSide });
  const blushMat = flat(0xff9fb2, { transparent: true, opacity: 0.55 });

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
      const o = new THREE.Mesh(geometry, inkMat);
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

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  /* ---------- head (chibi: roughly half the character's height) ---------- */
  const head = group(body, [0, 0.7, 0]);

  const HEAD_SCALE: V3 = [1.08, 0.95, 0.98];
  // z of the head surface at (x, y) in head space, so face details sit on the skin.
  const surfaceZ = (x: number, y: number) =>
    HEAD_SCALE[2] * Math.sqrt(Math.max(0, 1 - (x / HEAD_SCALE[0]) ** 2 - (y / HEAD_SCALE[1]) ** 2));

  ball(1, hairMat, head, [0, 0.08, -0.16], [1.16, 1.08, 1.0]); // back hair volume
  ball(1, skinMat, head, [0, 0, 0], HEAD_SCALE);
  mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, 1.28), hairCapMat, head, [0, 0.02, 0], [1.14, 1.0, 1.08], 0);

  const bangs: Array<[number, number, number]> = [
    [-0.7, 0.52, 0.3], [-0.35, 0.46, -0.2], [0, 0.5, 0.15], [0.35, 0.46, -0.25], [0.7, 0.52, -0.3]
  ];
  for (const [x, y, tilt] of bangs) {
    const strand = ball(0.3, hairMat, head, [x, y, surfaceZ(x, y) + 0.03], [1, 1.25, 0.55], 0.08);
    strand.rotation.z = tilt;
  }

  /* ---------- hair styles (toggled by visibility) ---------- */
  const sideLocks = group(head);
  for (const side of [-1, 1]) {
    const lock = capsule(0.16, 0.5, hairMat, sideLocks, [side * 1.02, -0.35, 0.1], [1, 1, 0.9], 0.07);
    lock.rotation.z = side * 0.1;
  }
  const longBack = group(head);
  capsule(0.6, 0.9, hairMat, longBack, [0, -0.55, -0.75], [1.15, 1, 0.45], 0.05);

  const twinTails: THREE.Group[] = [];
  const twinGroup = group(head);
  for (const side of [-1, 1]) {
    const pivot = group(twinGroup, [side * 1.05, 0.55, -0.1]);
    capsule(0.2, 0.8, hairMat, pivot, [0, -0.55, 0], [1, 1, 0.9], 0.07);
    ball(0.13, accentMat, pivot, [0, 0.02, 0], [1, 1, 1], 0.08);
    pivot.rotation.z = side * 0.35;
    twinTails.push(pivot);
  }
  const ponytail = group(head, [0, 0.55, -1.0]);
  capsule(0.22, 0.9, hairMat, ponytail, [0, -0.5, -0.25], [1, 1, 0.9], 0.07);
  ball(0.14, accentMat, ponytail, [0, 0, 0], [1, 1, 1], 0.08);
  ponytail.rotation.x = 0.45;

  const spikes = group(head);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.36;
    const spike = mesh(new THREE.ConeGeometry(0.17, 0.55, 12), hairMat, spikes, [x, 0.98 - Math.abs(x) * 0.22, 0.12 - Math.abs(x) * 0.1], [1, 1, 0.8], 0.1);
    spike.rotation.z = -x * 0.55;
    spike.rotation.x = i % 2 === 0 ? 0.15 : -0.1;
  }
  const ahoge = group(head, [0.05, 0.92, 0.1]);
  mesh(new THREE.ConeGeometry(0.08, 0.5, 12), hairMat, ahoge, [0, 0.25, 0], [1, 1, 1], 0.12);

  /* ---------- accessories ---------- */
  const catEars = group(head);
  for (const side of [-1, 1]) {
    const ear = group(catEars, [side * 0.62, 0.98, 0.12]);
    ear.rotation.z = -side * 0.35;
    mesh(new THREE.ConeGeometry(0.26, 0.5, 16), hairMat, ear, [0, 0.22, 0], [1, 1, 0.6], 0.07);
    mesh(new THREE.ConeGeometry(0.14, 0.28, 16), accentMat, ear, [0, 0.16, 0.06], [1, 1, 0.5], 0);
  }
  const headphones = group(head);
  const band = mesh(new THREE.TorusGeometry(1.28, 0.07, 10, 40, Math.PI), darkMat, headphones, [0, 0.0, 0], [1, 0.9, 1], 0.1);
  band.rotation.y = 0;
  for (const side of [-1, 1]) {
    const cup = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 24), accentMat, headphones, [side * 1.26, 0.0, 0.0], [1, 1, 1], 0.08);
    cup.rotation.z = Math.PI / 2;
  }
  const glasses = group(head);
  for (const side of [-1, 1]) {
    const x = side * 0.38;
    mesh(new THREE.TorusGeometry(0.24, 0.03, 10, 28), darkMat, glasses, [x, -0.2, surfaceZ(x, -0.2) + 0.14], [1, 1, 1], 0);
  }
  const bridge = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), darkMat, glasses, [0, -0.17, surfaceZ(0, -0.17) + 0.14], [1, 1, 1], 0);
  bridge.rotation.z = Math.PI / 2;
  const beret = group(head, [0.12, 0.98, 0.05]);
  beret.rotation.z = -0.2;
  mesh(new THREE.SphereGeometry(0.75, 28, 18), accentMat, beret, [0, 0, 0], [1, 0.32, 1], 0.06);
  mesh(new THREE.ConeGeometry(0.05, 0.14, 10), accentMat, beret, [0, 0.26, 0], [1, 1, 1], 0.1);
  const bow = group(head, [0.72, 0.62, 0.58]);
  bow.rotation.z = -0.5;
  for (const side of [-1, 1]) ball(0.17, accentMat, bow, [side * 0.17, 0, 0], [1.3, 0.8, 0.6], 0.08);
  ball(0.09, accentMat, bow, [0, 0, 0.03], [1, 1, 1], 0.1);

  /* ---------- face ---------- */
  const eyeTall = isBoy ? 1.1 : 1.3; // boys get slightly less tall eyes
  const makeEye = (side: number) => {
    const eye = group(head, [side * 0.38, -0.2, surfaceZ(side * 0.38, -0.2) + 0.02]);
    ball(0.17, irisMat, eye, [0, 0, 0], [1, eyeTall, 0.32], 0);
    ball(0.095, flat(0x241d3d), eye, [0, -0.01, 0.035], [1, eyeTall, 0.34], 0);
    ball(0.05, flat(0xffffff), eye, [0.06, 0.09, 0.08], [1, 1, 0.4], 0);
    ball(0.028, flat(0xffffff), eye, [-0.06, -0.08, 0.075], [1, 1, 0.4], 0);
    return eye;
  };
  const eyeL = makeEye(-1);
  const eyeR = makeEye(1);

  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 16, Math.PI), flat(0xb0576e));
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.46, surfaceZ(0, -0.46) + 0.02);
  head.add(mouth);
  const mouthO = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), flat(0x7a2f46));
  mouthO.position.set(0, -0.48, surfaceZ(0, -0.48) + 0.02);
  mouthO.visible = false;
  head.add(mouthO);
  for (const side of [-1, 1]) {
    const x = side * 0.66;
    ball(0.1, blushMat, head, [x, -0.36, surfaceZ(x, -0.36) + 0.01], [1.4, 0.6, 0.3], 0);
  }

  /* ---------- body ---------- */
  capsule(0.4, 0.3, outfitMat, body, [0, -0.85, 0], [isBoy ? 1.12 : 1, 1, 0.85]);
  const skirt = mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.32, 28), skirtMat, body, [0, -1.22, 0]);
  skirt.visible = !isBoy;
  const neckBow = group(body);
  ball(0.1, accentMat, neckBow, [-0.11, -0.5, 0.32], [1.2, 0.8, 0.7], 0.08);
  ball(0.1, accentMat, neckBow, [0.11, -0.5, 0.32], [1.2, 0.8, 0.7], 0.08);
  ball(0.06, accentMat, neckBow, [0, -0.5, 0.35], [1, 1, 0.8], 0.1);
  neckBow.visible = !isBoy;
  const tie = mesh(new THREE.ConeGeometry(0.09, 0.32, 4), accentMat, body, [0, -0.66, 0.35], [1, 1, 0.5], 0.1);
  tie.rotation.z = Math.PI; // tip pointing down
  tie.visible = isBoy;

  const makeArm = (side: number) => {
    const pivot = group(body, [side * 0.47, -0.65, 0]);
    capsule(0.1, 0.3, outfitMat, pivot, [0, -0.22, 0], [1, 1, 1], 0.08);
    ball(0.12, skinMat, pivot, [0, -0.5, 0], [1, 1, 1], 0.08);
    return pivot;
  };
  const makeLeg = (side: number) => {
    const pivot = group(body, [side * 0.2, -1.42, 0]);
    capsule(0.12, 0.2, sockMat, pivot, [0, -0.2, 0], [1, 1, 1], 0.08);
    const shorts = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.3, 18), skirtMat, pivot, [0, -0.1, 0], [1, 1, 1], 0.06);
    shorts.visible = isBoy;
    ball(0.15, shoeMat, pivot, [0, -0.4, 0.07], [1, 0.6, 1.5], 0.07);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  /* ---------- appearance ---------- */
  const applyAppearance = (a: Appearance) => {
    skinMat.color.set(a.skin);
    hairMat.color.set(a.hair);
    hairCapMat.color.set(a.hair);
    irisMat.color.set(a.eyes);
    outfitMat.color.set(a.outfit);
    skirtMat.color.set(a.skirt);
    accentMat.color.set(a.accent);
    shoeMat.color.set(a.skirt).multiplyScalar(0.55);

    sideLocks.visible = a.hairStyle === "fringe" || a.hairStyle === "long" || a.hairStyle === "twin-tails";
    longBack.visible = a.hairStyle === "long";
    twinGroup.visible = a.hairStyle === "twin-tails";
    ponytail.visible = a.hairStyle === "ponytail";
    spikes.visible = a.hairStyle === "spiky";
    ahoge.visible = a.ahoge && !isBoy;
    catEars.visible = a.accessory === "cat-ears";
    headphones.visible = a.accessory === "headphones";
    glasses.visible = a.accessory === "glasses";
    beret.visible = a.accessory === "beret";
    bow.visible = a.accessory === "bow";
  };
  applyAppearance(initial);

  let blinkTimer = 2.5;
  let blinkT = -1;
  const clamp = THREE.MathUtils.clamp;

  return {
    root,
    character: initial.character,
    applyAppearance,
    setFlat(isFlat: boolean) {
      for (const material of toonMaterials) {
        material.gradientMap = isFlat ? flatGradient : gradient;
        material.needsUpdate = true;
      }
    },
    update({ delta, time, pose }: AvatarFrame) {
      // Blinking layered on top of the pose's own eye state.
      blinkTimer -= delta;
      if (blinkTimer <= 0 && blinkT < 0) blinkT = 0;
      let blink = 0;
      if (blinkT >= 0) {
        blinkT += delta;
        const p = blinkT / 0.16;
        if (p >= 1) {
          blinkT = -1;
          blinkTimer = 2 + Math.random() * 3.5;
        } else {
          blink = p < 0.5 ? p * 2 : (1 - p) * 2;
        }
      }
      const eyeScale = 1 - clamp(Math.max(pose.eyeClose, blink), -0.35, 1) * 0.92;
      eyeL.scale.y = eyeScale;
      eyeR.scale.y = eyeScale;

      armL.rotation.set(pose.armLSwing, 0, -(0.12 + pose.armLRaise));
      armR.rotation.set(pose.armRSwing, 0, 0.12 + pose.armRRaise);
      legL.rotation.x = pose.legLSwing;
      legR.rotation.x = pose.legRSwing;

      body.position.y = pose.bodyY - pose.sit * SIT_DROP;
      body.rotation.set(pose.bodyPitch, 0, pose.bodyRoll);
      body.scale.y = pose.scaleY * (1 + Math.sin(time * 2.2) * pose.breath);
      head.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);

      ahoge.rotation.z = -0.3 + Math.sin(time * 3) * 0.12;
      const sway = Math.sin(time * 3);
      twinTails.forEach((tail, i) => { tail.rotation.z = (i === 0 ? -1 : 1) * (0.35 + sway * 0.06 + pose.bodyY * 0.2); });
      ponytail.rotation.x = 0.45 + Math.sin(time * 2.6) * 0.07 + pose.bodyY * 0.3;

      const open = pose.mouthOpen > 0.15;
      mouth.visible = !open;
      mouthO.visible = open;
      mouthO.scale.setScalar(0.6 + pose.mouthOpen * 0.9);
      mouth.scale.set(1 + pose.smile * 0.35, 1 + pose.smile * 0.3, 1);
      blushMat.opacity = clamp(0.5 + pose.blush * 0.45, 0, 1);
    },
    dispose() {
      root.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      gradient.dispose();
      flatGradient.dispose();
      root.removeFromParent();
    }
  };
}

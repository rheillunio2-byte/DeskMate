import * as THREE from "three";
import type { Appearance, Character } from "../../../shared/appearance";
import type { Avatar, AvatarFrame } from "./types";
import { createBuilders, disposeTree } from "./builders";

const SIT_DROP = 0.45;
const WHITE = new THREE.Color(0xffffff);

/**
 * Chibi cat or dog. They stand upright on the same skeleton as the people (arms, legs, head, body) so
 * every animation in the pose solver works unchanged, plus a tail and animal-specific ears/muzzle.
 * Colour roles: skin = fur, hair = markings (ears, tail tip, patches), outfit = hoodie, accent = nose/tag/bow.
 */
export function createProceduralAnimal(initial: Appearance): Avatar {
  const kind: "cat" | "dog" = initial.character === "dog" ? "dog" : "cat";
  const character: Character = kind;
  const b = createBuilders();
  const { toon, flat, mesh, ball, capsule, group } = b;

  const furMat = toon(0xf4a259);
  const marksMat = toon(0xb9651f);
  const muzzleMat = toon(0xffe9d2);
  const irisMat = toon(0x4fb286);
  const outfitMat = toon(0xa99aff);
  const accentMat = toon(0xff9fc0);
  const darkMat = toon(0x3a3166);
  const blushMat = flat(0xff9fb2, { transparent: true, opacity: 0.45 });

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const head = group(body, [0, 0.7, 0]);

  const HEAD_SCALE: [number, number, number] = [1.12, 0.96, 1.0];
  const surfaceZ = (x: number, y: number) =>
    HEAD_SCALE[2] * Math.sqrt(Math.max(0, 1 - (x / HEAD_SCALE[0]) ** 2 - (y / HEAD_SCALE[1]) ** 2));

  ball(1, furMat, head, [0, 0, 0], HEAD_SCALE);

  /* ---------- species features ---------- */
  const tailPivot = group(body, [0, -1.15, -0.35]);
  const tailTip = group(tailPivot, [0, 0.82, 0]);
  const ears: THREE.Group[] = [];
  let tongue: THREE.Mesh | null = null;

  if (kind === "cat") {
    for (const side of [-1, 1]) {
      const ear = group(head, [side * 0.7, 0.86, 0.05]);
      ear.rotation.z = -side * 0.3;
      mesh(new THREE.ConeGeometry(0.3, 0.58, 16), marksMat, ear, [0, 0.24, 0], [1, 1, 0.5], 0.07);
      mesh(new THREE.ConeGeometry(0.16, 0.32, 16), accentMat, ear, [0, 0.18, 0.06], [1, 1, 0.5], 0);
      ears.push(ear);
    }
    // tabby forehead stripes
    for (const x of [-0.16, 0, 0.16]) {
      capsule(0.03, 0.2 - Math.abs(x) * 0.4, marksMat, head, [x, 0.74, surfaceZ(x, 0.74) + 0.005], [1, 1, 0.4], 0);
    }
    ball(0.3, muzzleMat, head, [0, -0.36, surfaceZ(0, -0.36) - 0.03], [1, 0.65, 0.55], 0);
    ball(0.055, flat(0xff8fa3), head, [0, -0.26, 1.04], [1.2, 0.8, 0.8], 0);
    for (const side of [-1, 1]) {
      const m = mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 12, Math.PI), flat(0x7a2f46), head, [side * 0.06, -0.37, 1.045], [1, 1, 1], 0);
      m.rotation.z = Math.PI;
      for (let i = 0; i < 3; i++) {
        const whisker = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), flat(0x3a3166), head, [side * 0.92, -0.28 + i * 0.07, 0.62], [1, 1, 1], 0);
        whisker.rotation.z = Math.PI / 2 + side * (i - 1) * 0.16;
      }
    }
    // tail: tall S-curve
    capsule(0.1, 0.65, furMat, tailPivot, [0, 0.45, 0], [1, 1, 1], 0.08);
    capsule(0.09, 0.4, marksMat, tailTip, [0, 0.3, 0], [1, 1, 1], 0.08);
    tailPivot.rotation.x = -0.55;
    tailTip.rotation.x = -0.45;
  } else {
    for (const side of [-1, 1]) {
      const ear = group(head, [side * 1.0, 0.45, 0]);
      ear.rotation.z = side * 0.22;
      capsule(0.22, 0.5, marksMat, ear, [side * 0.05, -0.28, 0], [0.7, 1, 1], 0.07);
      ears.push(ear);
    }
    // eye patch on the right eye
    ball(0.24, marksMat, head, [0.38, -0.2, surfaceZ(0.38, -0.2) + 0.005], [1, 1.1, 0.25], 0);
    ball(0.45, muzzleMat, head, [0, -0.3, surfaceZ(0, -0.3) - 0.05], [1, 0.72, 0.6], 0.04);
    ball(0.11, flat(0x2b2342), head, [0, -0.2, 1.15], [1.2, 0.85, 0.8], 0);
    tongue = ball(0.07, flat(0xff7f9a), head, [0, -0.52, 1.12], [1, 1.3, 0.5], 0);
    tongue.visible = false;
    // short wagging tail
    capsule(0.1, 0.42, furMat, tailPivot, [0, 0.3, 0], [1, 1, 1], 0.08);
    tailPivot.rotation.x = -0.9;
  }

  /* ---------- face ---------- */
  const slit = kind === "cat";
  const makeEye = (side: number) => {
    const eye = group(head, [side * 0.38, -0.2, surfaceZ(side * 0.38, -0.2) + 0.03]);
    ball(0.17, irisMat, eye, [0, 0, 0], [slit ? 0.95 : 1, 1.3, 0.32], 0);
    ball(0.095, flat(0x241d3d), eye, [0, -0.01, 0.035], [slit ? 0.4 : 1, 1.3, 0.34], 0);
    ball(0.05, flat(0xffffff), eye, [0.06, 0.09, 0.08], [1, 1, 0.4], 0);
    ball(0.028, flat(0xffffff), eye, [-0.06, -0.08, 0.075], [1, 1, 0.4], 0);
    return eye;
  };
  const eyeL = makeEye(-1);
  const eyeR = makeEye(1);

  const mouthZ = kind === "dog" ? 1.15 : 1.05;
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 16, Math.PI), flat(0x7a2f46));
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, kind === "dog" ? -0.4 : -0.45, mouthZ);
  head.add(mouth);
  const mouthO = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), flat(0x7a2f46));
  mouthO.position.set(0, -0.46, mouthZ);
  mouthO.visible = false;
  head.add(mouthO);
  for (const side of [-1, 1]) {
    const x = side * 0.7;
    ball(0.1, blushMat, head, [x, -0.34, surfaceZ(x, -0.34) + 0.01], [1.4, 0.6, 0.3], 0);
  }

  /* ---------- accessories (the ones that fit an animal's head) ---------- */
  const glasses = group(head);
  for (const side of [-1, 1]) {
    const x = side * 0.38;
    mesh(new THREE.TorusGeometry(0.24, 0.03, 10, 28), darkMat, glasses, [x, -0.2, surfaceZ(x, -0.2) + 0.15], [1, 1, 1], 0);
  }
  const bridge = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), darkMat, glasses, [0, -0.17, surfaceZ(0, -0.17) + 0.15], [1, 1, 1], 0);
  bridge.rotation.z = Math.PI / 2;
  const beret = group(head, [0.05, 0.92, 0.05]);
  beret.rotation.z = -0.2;
  mesh(new THREE.SphereGeometry(0.75, 28, 18), accentMat, beret, [0, 0, 0], [1, 0.32, 1], 0.06);
  mesh(new THREE.ConeGeometry(0.05, 0.14, 10), accentMat, beret, [0, 0.26, 0], [1, 1, 1], 0.1);
  const bow = group(head, [0.78, 0.5, 0.45]);
  bow.rotation.z = -0.5;
  for (const side of [-1, 1]) ball(0.17, accentMat, bow, [side * 0.17, 0, 0], [1.3, 0.8, 0.6], 0.08);
  ball(0.09, accentMat, bow, [0, 0, 0.03], [1, 1, 1], 0.1);

  /* ---------- body: hoodie, tag and paws ---------- */
  capsule(0.4, 0.3, outfitMat, body, [0, -0.85, 0], [1.05, 1, 0.88]);
  const collar = mesh(new THREE.TorusGeometry(0.34, 0.08, 10, 24), accentMat, body, [0, -0.52, 0.02], [1, 1, 1], 0.06);
  collar.rotation.x = Math.PI / 2;
  ball(0.07, accentMat, body, [0, -0.64, 0.36], [1, 1, 0.8], 0.1);

  const makeArm = (side: number) => {
    const pivot = group(body, [side * 0.47, -0.65, 0]);
    capsule(0.1, 0.3, furMat, pivot, [0, -0.22, 0], [1, 1, 1], 0.08);
    ball(0.13, muzzleMat, pivot, [0, -0.5, 0], [1, 1, 1], 0.08);
    return pivot;
  };
  const makeLeg = (side: number) => {
    const pivot = group(body, [side * 0.2, -1.42, 0]);
    capsule(0.13, 0.2, furMat, pivot, [0, -0.2, 0], [1, 1, 1], 0.08);
    ball(0.15, muzzleMat, pivot, [0, -0.4, 0.07], [1, 0.6, 1.4], 0.07);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  /* ---------- appearance ---------- */
  const applyAppearance = (a: Appearance) => {
    furMat.color.set(a.skin);
    marksMat.color.set(a.hair);
    muzzleMat.color.set(a.skin).lerp(WHITE, 0.55);
    irisMat.color.set(a.eyes);
    outfitMat.color.set(a.outfit);
    accentMat.color.set(a.accent);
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
    character,
    applyAppearance,
    setFlat: b.setFlat,
    update({ delta, time, pose }: AvatarFrame) {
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

      // Tail: lazy sway for the cat; the dog wags harder when happy or bouncing.
      if (kind === "cat") {
        tailPivot.rotation.z = Math.sin(time * 2) * 0.22;
        tailTip.rotation.z = Math.sin(time * 2 + 1) * 0.3;
      } else {
        const happy = clamp(pose.smile, 0, 1) + (pose.bodyY > 0.1 ? 0.5 : 0);
        tailPivot.rotation.z = Math.sin(time * (8 + happy * 10)) * (0.25 + happy * 0.35);
      }
      // Ears: a little twitch, perkier when startled.
      const perk = clamp(-pose.eyeClose, 0, 1) * 0.3;
      ears.forEach((ear, i) => {
        const side = i === 0 ? -1 : 1;
        ear.rotation.z = (kind === "cat" ? -side * 0.3 : side * 0.22) + Math.sin(time * 1.7 + i * 2) * 0.04 - side * perk * (kind === "cat" ? -1 : 1);
      });

      const open = pose.mouthOpen > 0.15;
      mouth.visible = !open;
      mouthO.visible = open;
      mouthO.scale.setScalar(0.6 + pose.mouthOpen * 0.9);
      mouth.scale.set(1 + pose.smile * 0.3, 1 + pose.smile * 0.3, 1);
      if (tongue) tongue.visible = open || pose.smile > 0.6;
      blushMat.opacity = clamp(0.4 + pose.blush * 0.5, 0, 1);
    },
    dispose() {
      disposeTree(root);
      b.disposeTextures();
      root.removeFromParent();
    }
  };
}

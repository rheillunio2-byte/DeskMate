import * as THREE from "three";
import { VRMUtils } from "@pixiv/three-vrm";
import type { VRM } from "@pixiv/three-vrm";
import type { Avatar, AvatarFrame } from "./types";

const TARGET_HEIGHT = 3.8; // world units; matches the procedural chibi's footprint in the overlay camera
const FEET_Y = -1.9;
// Arm rest: VRM T-pose arms are horizontal; hanging with a slight outward angle is 1.5708 - 0.4 below that.
const ARM_REST = Math.PI / 2 - 0.4;

/**
 * Wraps a loaded VRM as an Avatar. Normalises scale/position, then drives only what the model
 * actually has: humanoid bones from the shared pose, the expression manager for blinking, smiling and
 * mouth shapes, and the VRM look-at system for the eyes. Missing parts are skipped, never faked.
 */
export function createVrmAvatar(vrm: VRM): Avatar {
  const root = new THREE.Group(); // positioned/bobbed by us
  const holder = new THREE.Group(); // uniformly scaled so the model has a standard height
  root.add(holder);
  holder.add(vrm.scene);

  // Measure in the model's rest pose (before any arm lowering) so the height is the real height.
  vrm.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(vrm.scene);
  const height = box.max.y - box.min.y;
  if (!Number.isFinite(height) || height < 0.01) {
    VRMUtils.deepDispose(vrm.scene);
    throw new Error("The model has no measurable size.");
  }
  const scale = TARGET_HEIGHT / height;
  holder.scale.setScalar(scale);
  holder.position.set(-((box.min.x + box.max.x) / 2) * scale, FEET_Y - box.min.y * scale, 0);

  const bone = (name: string) => vrm.humanoid.getNormalizedBoneNode(name as never);
  const hips = bone("hips");
  const spine = bone("spine");
  const chest = bone("chest");
  const neck = bone("neck");
  const head = bone("head");
  const upperArmL = bone("leftUpperArm");
  const upperArmR = bone("rightUpperArm");
  const lowerArmL = bone("leftLowerArm");
  const lowerArmR = bone("rightLowerArm");
  const upperLegL = bone("leftUpperLeg");
  const upperLegR = bone("rightUpperLeg");
  const lowerLegL = bone("leftLowerLeg");
  const lowerLegR = bone("rightLowerLeg");

  // How far to lower the model when sitting, derived from this model's own hip height.
  root.updateMatrixWorld(true);
  const hipsY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : FEET_Y + TARGET_HEIGHT * 0.5;
  const sitDrop = Math.max(0, (hipsY - FEET_Y) * 0.78);

  // Gentle gaze target in front of the character; the look-at system moves the eyes toward it.
  const gaze = new THREE.Object3D();
  gaze.position.set(0, 1.4, 6);
  root.add(gaze);
  if (vrm.lookAt) vrm.lookAt.target = gaze;

  let blinkTimer = 2.5;
  let blinkT = -1;
  let flatten = false;
  const rot = (node: typeof hips, x: number, y: number, z: number) => {
    if (node) node.rotation.set(x, y, z);
  };
  const clamp = THREE.MathUtils.clamp;

  return {
    root,
    setFlat(isFlat: boolean) {
      flatten = isFlat;
    },
    update({ delta, time, pose }: AvatarFrame) {
      // Arms: pose "raise" is measured from hanging; convert to the T-pose-relative Z rotation.
      rot(upperArmL, pose.armLSwing, 0, -(ARM_REST - pose.armLRaise));
      rot(upperArmR, pose.armRSwing, 0, ARM_REST - pose.armRRaise);
      rot(lowerArmL, 0, 0, -(0.12 + pose.armLBend));
      rot(lowerArmR, 0, 0, 0.12 + pose.armRBend);
      rot(upperLegL, pose.legLSwing, 0, 0);
      rot(upperLegR, pose.legRSwing, 0, 0);
      rot(lowerLegL, pose.legLBend, 0, 0);
      rot(lowerLegR, pose.legRBend, 0, 0);

      const breathe = Math.sin(time * 2.2) * pose.breath;
      rot(spine, pose.bodyPitch * 0.6 + breathe, 0, pose.bodyRoll * 0.6);
      rot(chest, pose.bodyPitch * 0.4 + breathe * 0.7, 0, pose.bodyRoll * 0.4);
      rot(neck, pose.headPitch * 0.3, pose.headYaw * 0.3, pose.headRoll * 0.3);
      rot(head, pose.headPitch * 0.7, pose.headYaw * 0.7, pose.headRoll * 0.7);
      if (hips) hips.rotation.set(0, 0, 0);

      root.position.y = pose.bodyY - pose.sit * sitDrop;
      // 2D mode squashes the model's depth into a flat "paper cut-out" (experimental for VRM).
      holder.scale.set(scale, scale * pose.scaleY, flatten ? scale * 0.04 : scale);

      // Eyes follow a wandering target, and turn further when the head turns.
      gaze.position.x = Math.sin(time * 0.4) * 1.6 + pose.headYaw * 3;
      gaze.position.y = 1.4 + Math.sin(time * 0.31) * 0.6 - pose.headPitch * 2;

      const expressions = vrm.expressionManager;
      if (expressions) {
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
        expressions.setValue("blink", Math.max(blink, clamp(pose.eyeClose, 0, 1)));
        expressions.setValue("happy", clamp(pose.smile, 0, 1) * 0.8);
        expressions.setValue("aa", clamp(pose.mouthOpen, 0, 1) * 0.6);
        expressions.setValue("surprised", clamp(-pose.eyeClose * 3, 0, 1));
      }

      vrm.update(delta); // applies normalised bones to the real skeleton, expressions, look-at, spring bones
    },
    dispose() {
      root.removeFromParent();
      VRMUtils.deepDispose(vrm.scene);
    }
  };
}

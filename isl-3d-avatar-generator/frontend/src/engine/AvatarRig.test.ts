import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { AvatarRig } from "./AvatarRig";
import { JOINT_NAMES } from "./validation";

describe("AvatarRig", () => {
  it("builds a neutral procedural avatar with named body and finger joints", () => {
    const rig = AvatarRig.createProcedural();
    expect(rig.joints.size).toBe(JOINT_NAMES.length);
    expect(rig.root.getObjectByName("head")).toBeDefined();
    expect(rig.root.getObjectByName("rightIndex3")).toBeDefined();
    expect(rig.root.getObjectByName("leftLittle3")).toBeDefined();
  });

  it("applies and resets a joint quaternion", () => {
    const rig = AvatarRig.createProcedural();
    const before = rig.joints.get("rightWrist")?.quaternion.clone();
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.7);
    rig.setPose({ rightWrist: [rotation.x, rotation.y, rotation.z, rotation.w] });
    expect(rig.joints.get("rightWrist")?.quaternion.angleTo(rotation)).toBeCloseTo(0);
    rig.resetPose();
    expect(rig.joints.get("rightWrist")?.quaternion.angleTo(before!)).toBeCloseTo(0);
  });

  it("animates the procedural mouth and eyebrows from facial tracks", () => {
    const rig = AvatarRig.createProcedural();
    const mouth = rig.root.getObjectByName("mouth") as THREE.Mesh;
    const leftBrow = rig.root.getObjectByName("leftEyebrow");
    const neutralMouthHeight = mouth.scale.y;
    const neutralBrowHeight = leftBrow?.position.y;

    rig.setFace({ mouth_open: 1, left_brow_raise: 0.5, right_brow_raise: 0.25 });

    expect(mouth.scale.y).toBeGreaterThan(neutralMouthHeight);
    expect(leftBrow?.position.y).toBeGreaterThan(neutralBrowHeight!);
    rig.resetPose();
    expect(mouth.scale.y).toBeCloseTo(neutralMouthHeight);
    expect(leftBrow?.position.y).toBeCloseTo(neutralBrowHeight!);
  });

  it("keeps animated fingertips in front of the torso", () => {
    const rig = AvatarRig.createProcedural();
    const amount = Math.sin(0.8 / 2);
    const rest = Math.cos(0.8 / 2);
    rig.setPose({
      leftShoulder: [0, 0, amount, rest],
      rightShoulder: [0, 0, -amount, rest],
    });
    rig.root.updateMatrixWorld(true);

    for (const side of ["left", "right"]) {
      for (const finger of ["Thumb", "Index", "Middle", "Ring", "Little"]) {
        const tip = rig.root.getObjectByName(`${side}${finger}Tip`);
        expect(tip).toBeDefined();
        const position = tip!.getWorldPosition(new THREE.Vector3());
        if (position.y >= 1.02 && position.y <= 1.76 && Math.abs(position.x) < 0.39) {
          expect(position.z).toBeGreaterThanOrEqual(-0.001);
        }
      }
    }
  });
});

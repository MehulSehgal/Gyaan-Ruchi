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
});

import * as THREE from "three";
import type { MotionClip, QuaternionTuple } from "./types";

function rotation(x: number, y: number, z: number): QuaternionTuple {
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  return [quaternion.x, quaternion.y, quaternion.z, quaternion.w];
}

export const technicalArmWave: MotionClip = {
  schema_version: 1,
  gloss: "TECHNICAL_DEMO_ARM_WAVE",
  classification: "technical-demo",
  fps: 30,
  duration: 1.8,
  frames: [
    { time: 0, joints: {} },
    { time: 0.35, joints: { rightShoulder: rotation(0, 0, 1.15), rightElbow: rotation(0, 0, -0.5) } },
    { time: 0.6, joints: { rightShoulder: rotation(0, 0, 1.15), rightElbow: rotation(0, 0, -0.5), rightWrist: rotation(0.2, 0, -0.6) } },
    { time: 0.85, joints: { rightShoulder: rotation(0, 0, 1.15), rightElbow: rotation(0, 0, -0.5), rightWrist: rotation(-0.2, 0, 0.6) } },
    { time: 1.1, joints: { rightShoulder: rotation(0, 0, 1.15), rightElbow: rotation(0, 0, -0.5), rightWrist: rotation(0.2, 0, -0.6) } },
    { time: 1.4, joints: { rightShoulder: rotation(0, 0, 1.15), rightElbow: rotation(0, 0, -0.5) } },
    { time: 1.8, joints: {} },
  ],
};

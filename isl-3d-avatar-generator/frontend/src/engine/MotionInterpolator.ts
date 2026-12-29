import * as THREE from "three";
import type { MotionClip, QuaternionTuple } from "./types";

export class MotionInterpolator {
  static sample(motion: MotionClip, time: number): Record<string, QuaternionTuple> {
    const boundedTime = THREE.MathUtils.clamp(time, 0, motion.duration);
    const frames = motion.frames;
    if (boundedTime <= frames[0].time) return frames[0].joints;
    const lastFrame = frames[frames.length - 1];
    if (boundedTime >= lastFrame.time) return lastFrame.joints;

    let upperIndex = frames.findIndex((frame) => frame.time >= boundedTime);
    if (upperIndex <= 0) upperIndex = 1;
    const lower = frames[upperIndex - 1];
    const upper = frames[upperIndex];
    const span = upper.time - lower.time;
    const amount = span === 0 ? 1 : (boundedTime - lower.time) / span;
    const joints: Record<string, QuaternionTuple> = {};
    const names = new Set([...Object.keys(lower.joints), ...Object.keys(upper.joints)]);

    for (const name of names) {
      const from = lower.joints[name] ?? upper.joints[name];
      const to = upper.joints[name] ?? lower.joints[name];
      const fromQuaternion = new THREE.Quaternion(...from);
      const toQuaternion = new THREE.Quaternion(...to);
      fromQuaternion.slerp(toQuaternion, amount).normalize();
      joints[name] = [
        fromQuaternion.x,
        fromQuaternion.y,
        fromQuaternion.z,
        fromQuaternion.w,
      ];
    }
    return joints;
  }
}

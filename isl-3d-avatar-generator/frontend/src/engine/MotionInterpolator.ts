import * as THREE from "three";
import type { FacialMotion, MotionClip, MotionFrame, QuaternionTuple } from "./types";

export class MotionInterpolator {
  static sample(motion: MotionClip, time: number): Record<string, QuaternionTuple> {
    return MotionInterpolator.sampleFrame(motion, time).joints;
  }

  static sampleFrame(motion: MotionClip, time: number): MotionFrame {
    const boundedTime = THREE.MathUtils.clamp(time, 0, motion.duration);
    const frames = motion.frames;
    if (boundedTime <= frames[0].time) return frames[0];
    const lastFrame = frames[frames.length - 1];
    if (boundedTime >= lastFrame.time) return lastFrame;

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
    return {
      time: boundedTime,
      joints,
      face: MotionInterpolator.interpolateFace(lower.face, upper.face, amount),
    };
  }

  static blendPoses(
    from: Record<string, QuaternionTuple>,
    to: Record<string, QuaternionTuple>,
    amount: number,
  ): Record<string, QuaternionTuple> {
    const blended: Record<string, QuaternionTuple> = {};
    const names = new Set([...Object.keys(from), ...Object.keys(to)]);
    for (const name of names) {
      const start = new THREE.Quaternion(...(from[name] ?? to[name]));
      const end = new THREE.Quaternion(...(to[name] ?? from[name]));
      start.slerp(end, THREE.MathUtils.clamp(amount, 0, 1)).normalize();
      blended[name] = [start.x, start.y, start.z, start.w];
    }
    return blended;
  }

  static blendFace(
    from: FacialMotion | null | undefined,
    to: FacialMotion | null | undefined,
    amount: number,
  ): FacialMotion {
    const start = from ?? { mouth_open: 0, left_brow_raise: 0, right_brow_raise: 0 };
    const end = to ?? { mouth_open: 0, left_brow_raise: 0, right_brow_raise: 0 };
    const boundedAmount = THREE.MathUtils.clamp(amount, 0, 1);
    return {
      mouth_open: THREE.MathUtils.lerp(start.mouth_open, end.mouth_open, boundedAmount),
      left_brow_raise: THREE.MathUtils.lerp(
        start.left_brow_raise,
        end.left_brow_raise,
        boundedAmount,
      ),
      right_brow_raise: THREE.MathUtils.lerp(
        start.right_brow_raise,
        end.right_brow_raise,
        boundedAmount,
      ),
    };
  }

  private static interpolateFace(
    lower: FacialMotion | null | undefined,
    upper: FacialMotion | null | undefined,
    amount: number,
  ): FacialMotion | undefined {
    if (!lower && !upper) return undefined;
    return MotionInterpolator.blendFace(lower, upper, amount);
  }
}

import { describe, expect, it } from "vitest";
import { MotionInterpolator } from "./MotionInterpolator";
import type { MotionClip } from "./types";

const testMotion: MotionClip = {
  schema_version: 1,
  gloss: "TECHNICAL_TEST",
  classification: "technical-demo",
  fps: 30,
  duration: 1,
  frames: [
    { time: 0, joints: { rightWrist: [0, 0, 0, 1] } },
    { time: 1, joints: { rightWrist: [0, 0, 1, 0] } },
  ],
};

describe("MotionInterpolator", () => {
  it("uses quaternion slerp between timestamped frames", () => {
    const pose = MotionInterpolator.sample(testMotion, 0.5);
    expect(pose.rightWrist).toBeDefined();
    expect(Math.hypot(...pose.rightWrist)).toBeCloseTo(1);
    expect(pose.rightWrist[2]).toBeCloseTo(Math.SQRT1_2);
    expect(pose.rightWrist[3]).toBeCloseTo(Math.SQRT1_2);
  });

  it("clamps samples outside the motion duration", () => {
    expect(MotionInterpolator.sample(testMotion, -2)).toEqual(testMotion.frames[0].joints);
    expect(MotionInterpolator.sample(testMotion, 3)).toEqual(testMotion.frames[1].joints);
  });

  it("interpolates facial motion alongside joint tracks", () => {
    const motion: MotionClip = {
      ...testMotion,
      frames: [
        {
          time: 0,
          joints: {},
          face: { mouth_open: 0, left_brow_raise: 0, right_brow_raise: 0 },
        },
        {
          time: 1,
          joints: {},
          face: { mouth_open: 1, left_brow_raise: 0.5, right_brow_raise: 0.25 },
        },
      ],
    };

    expect(MotionInterpolator.sampleFrame(motion, 0.5).face).toEqual({
      mouth_open: 0.5,
      left_brow_raise: 0.25,
      right_brow_raise: 0.125,
    });
  });
});

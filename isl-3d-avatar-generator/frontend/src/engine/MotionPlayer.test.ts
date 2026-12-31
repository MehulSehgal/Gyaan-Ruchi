import { describe, expect, it } from "vitest";
import { AvatarRig } from "./AvatarRig";
import { MotionPlayer } from "./MotionPlayer";
import type { MotionClip } from "./types";

const clip = (
  gloss: string,
  endRotation: [number, number, number, number],
): MotionClip => ({
  schema_version: 1,
  gloss,
  classification: "source-derived-unverified",
  fps: 30,
  duration: 1,
  frames: [
    { time: 0, joints: { rightWrist: [0, 0, 0, 1] } },
    { time: 1, joints: { rightWrist: endRotation } },
  ],
});

describe("MotionPlayer", () => {
  it("blends from the current pose when loading the next lesson word", () => {
    const rig = AvatarRig.createProcedural();
    const player = new MotionPlayer(rig);
    const halfTurn: [number, number, number, number] = [0, 0, Math.SQRT1_2, Math.SQRT1_2];
    player.load(clip("FIRST", halfTurn));
    player.play(0);
    player.update(1000);
    const before = rig.joints.get("rightWrist")?.quaternion.clone();

    player.loadWithBlend(clip("NEXT", [0, 0, 0, 1]));
    player.play(1000);
    player.update(1000);
    expect(rig.joints.get("rightWrist")?.quaternion.angleTo(before!)).toBeCloseTo(0);
    player.update(1100);
    expect(rig.joints.get("rightWrist")?.quaternion.angleTo(before!)).toBeGreaterThan(0);
  });
});

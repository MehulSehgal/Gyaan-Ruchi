import type { MotionClip, QuaternionTuple } from "./types";

export const MAX_MOTION_SECONDS = 60;
export const MAX_MOTION_FRAMES = 1800;

export const JOINT_NAMES = [
  "neck",
  "head",
  "leftShoulder",
  "leftElbow",
  "leftWrist",
  "rightShoulder",
  "rightElbow",
  "rightWrist",
  ...["left", "right"].flatMap((side) =>
    ["Thumb", "Index", "Middle", "Ring", "Little"].flatMap((finger) =>
      [1, 2, 3].map((segment) => `${side}${finger}${segment}`),
    ),
  ),
  "leftHip",
  "leftKnee",
  "leftAnkle",
  "rightHip",
  "rightKnee",
  "rightAnkle",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isQuaternion(value: unknown): value is QuaternionTuple {
  if (!Array.isArray(value) || value.length !== 4 || !value.every(Number.isFinite)) {
    return false;
  }
  const magnitude = Math.hypot(value[0], value[1], value[2], value[3]);
  return magnitude > 0.5 && magnitude < 1.5;
}

function isFacialMotion(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return ["mouth_open", "left_brow_raise", "right_brow_raise"].every((name) => {
    const amount = value[name];
    return typeof amount === "number" && Number.isFinite(amount) && amount >= 0 && amount <= 1;
  });
}

export function validateMotion(value: unknown): value is MotionClip {
  if (!isRecord(value)) return false;
  if (
    value.schema_version !== 1 ||
    typeof value.gloss !== "string" ||
    value.gloss.length < 1 ||
    value.gloss.length > 120 ||
    (value.classification !== "technical-demo" &&
      value.classification !== "source-derived-unverified" &&
      value.classification !== "verified-isl") ||
    typeof value.fps !== "number" ||
    !Number.isFinite(value.fps) ||
    value.fps < 1 ||
    value.fps > 120 ||
    typeof value.duration !== "number" ||
    !Number.isFinite(value.duration) ||
    value.duration <= 0 ||
    value.duration > MAX_MOTION_SECONDS ||
    !Array.isArray(value.frames) ||
    value.frames.length < 1 ||
    value.frames.length > MAX_MOTION_FRAMES
  ) {
    return false;
  }
  if (value.classification === "verified-isl" &&
      (typeof value.reviewed_by !== "string" || value.reviewed_by.trim().length === 0)) {
    return false;
  }

  let previousTime = -1;
  for (const frame of value.frames) {
    if (
      !isRecord(frame) ||
      typeof frame.time !== "number" ||
      !Number.isFinite(frame.time) ||
      frame.time < 0 ||
      frame.time > value.duration ||
      frame.time < previousTime ||
      !isRecord(frame.joints) ||
      (frame.face !== undefined && frame.face !== null && !isFacialMotion(frame.face))
    ) {
      return false;
    }
    previousTime = frame.time;
    for (const [joint, rotation] of Object.entries(frame.joints)) {
      if (!JOINT_NAMES.includes(joint as (typeof JOINT_NAMES)[number]) ||
          !isQuaternion(rotation)) {
        return false;
      }
    }
  }
  return true;
}

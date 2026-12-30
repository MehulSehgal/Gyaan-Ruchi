export type QuaternionTuple = [number, number, number, number];

export type MotionClassification =
  | "technical-demo"
  | "source-derived-unverified"
  | "verified-isl";

export interface MotionFrame {
  time: number;
  joints: Record<string, QuaternionTuple>;
}

export interface MotionClip {
  schema_version: 1;
  gloss: string;
  classification: MotionClassification;
  fps: number;
  duration: number;
  frames: MotionFrame[];
  reviewed_by?: string | null;
}

export type PlaybackStatus = "idle" | "playing" | "paused" | "ended";

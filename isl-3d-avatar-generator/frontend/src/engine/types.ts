export type QuaternionTuple = [number, number, number, number];

export type MotionClassification =
  | "technical-demo"
  | "source-derived-unverified"
  | "verified-isl";

export interface MotionFrame {
  time: number;
  joints: Record<string, QuaternionTuple>;
  face?: FacialMotion | null;
}

export interface FacialMotion {
  mouth_open: number;
  left_brow_raise: number;
  right_brow_raise: number;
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

export interface LessonSentence {
  id: string;
  caption: string;
  sign_words: string[];
  picture: string;
  picture_label: string;
}

export interface SigningLesson {
  chapter_number: number;
  title: string;
  gloss_status: string;
  sentences: LessonSentence[];
}

export type PlaybackStatus = "idle" | "playing" | "paused" | "ended";

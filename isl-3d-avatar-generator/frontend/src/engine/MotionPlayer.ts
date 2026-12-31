import { AvatarRig } from "./AvatarRig";
import { MotionInterpolator } from "./MotionInterpolator";
import { validateMotion } from "./validation";
import type { MotionClip, PlaybackStatus } from "./types";

export class MotionPlayer {
  private motion: MotionClip | null = null;
  private status: PlaybackStatus = "idle";
  private startedAt = 0;
  private timelineAtStart = 0;
  private pausedAt = 0;
  private speed = 1;
  private loop = false;
  private blendFrom: Record<string, [number, number, number, number]> | null = null;
  private blendFaceFrom: MotionClip["frames"][number]["face"] = null;
  private blendDuration = 0;
  private returningToRest = false;
  private restStartedAt = 0;
  private restDuration = 0.35;

  constructor(private readonly rig: AvatarRig) {}

  getPlaybackStatus(): PlaybackStatus {
    return this.status;
  }

  getSpeed(): number {
    return this.speed;
  }

  getLoop(): boolean {
    return this.loop;
  }

  load(motion: unknown): void {
    if (!validateMotion(motion)) {
      throw new Error("Motion data is invalid or exceeds supported limits.");
    }
    this.motion = motion;
    this.blendFrom = null;
    this.blendFaceFrom = null;
    this.blendDuration = 0;
    this.returningToRest = false;
    this.reset();
  }

  loadWithBlend(motion: unknown, duration = 0.2): void {
    if (!validateMotion(motion)) {
      throw new Error("Motion data is invalid or exceeds supported limits.");
    }
    if (!Number.isFinite(duration) || duration < 0 || duration > 1) {
      throw new Error("Motion blend duration must be between 0 and 1 second.");
    }
    const currentPose = this.rig.getPose();
    this.blendFrom = duration > 0 ? currentPose : null;
    this.blendFaceFrom = this.rig.getFace();
    this.blendDuration = duration;
    if (duration === 0) {
      this.blendFaceFrom = null;
    }
    this.motion = motion;
    this.status = "idle";
    this.timelineAtStart = 0;
    this.pausedAt = 0;
    this.returningToRest = false;
    this.rig.setPose(currentPose);
    this.rig.setFace(this.blendFaceFrom);
  }

  play(now = performance.now()): void {
    if (!this.motion) throw new Error("Load a valid motion before playing.");
    this.timelineAtStart = 0;
    this.startedAt = now;
    this.status = "playing";
  }

  pause(now = performance.now()): void {
    if (this.status !== "playing") return;
    this.pausedAt = this.currentTime(now);
    this.status = "paused";
  }

  resume(now = performance.now()): void {
    if (this.status !== "paused" || !this.motion) return;
    this.timelineAtStart = this.pausedAt;
    this.startedAt = now;
    this.status = "playing";
  }

  reset(): void {
    this.status = "idle";
    this.timelineAtStart = 0;
    this.pausedAt = 0;
    this.blendFrom = null;
    this.blendFaceFrom = null;
    this.blendDuration = 0;
    this.rig.resetPose();
    if (this.motion) this.rig.setPose(this.motion.frames[0].joints);
    if (this.motion) this.rig.setFace(this.motion.frames[0].face);
  }

  clear(): void {
    this.motion = null;
    this.status = "idle";
    this.timelineAtStart = 0;
    this.pausedAt = 0;
    this.blendFrom = null;
    this.blendFaceFrom = null;
    this.blendDuration = 0;
    this.returningToRest = false;
    this.rig.resetPose();
  }

  setSpeed(speed: number, now = performance.now()): void {
    if (!Number.isFinite(speed) || speed < 0.25 || speed > 2) {
      throw new Error("Playback speed must be between 0.25x and 2x.");
    }
    if (this.status === "playing") {
      this.timelineAtStart = this.currentTime(now);
      this.startedAt = now;
    }
    this.speed = speed;
  }

  setLoop(loop: boolean): void {
    this.loop = loop;
  }

  returnToRest(duration = 0.35, now = performance.now()): void {
    this.blendFrom = this.rig.getPose();
    this.blendFaceFrom = this.rig.getFace();
    this.restStartedAt = now;
    this.restDuration = Math.max(0.05, Math.min(duration, 1));
    this.returningToRest = true;
    this.motion = null;
    this.status = "idle";
  }

  update(now: number): void {
    if (this.returningToRest && this.blendFrom) {
      const amount = Math.min((now - this.restStartedAt) / (this.restDuration * 1000), 1);
      const eased = amount * amount * (3 - 2 * amount);
      this.rig.setPose(
        MotionInterpolator.blendPoses(this.blendFrom, this.rig.getNeutralPose(), eased),
      );
      this.rig.setFace(MotionInterpolator.blendFace(this.blendFaceFrom, null, eased));
      if (amount >= 1) {
        this.returningToRest = false;
        this.blendFrom = null;
        this.blendFaceFrom = null;
      }
      return;
    }
    if (!this.motion || this.status !== "playing") return;
    let time = this.currentTime(now);
    if (time >= this.motion.duration) {
      if (this.loop) {
        time %= this.motion.duration;
        this.timelineAtStart = time;
        this.startedAt = now;
      } else {
        time = this.motion.duration;
        this.status = "ended";
      }
    }
    const frame = MotionInterpolator.sampleFrame(this.motion, time);
    const targetPose = { ...this.rig.getNeutralPose(), ...frame.joints };
    if (this.blendFrom && this.blendDuration > 0) {
      const amount = Math.min(time / this.blendDuration, 1);
      this.rig.setPose(MotionInterpolator.blendPoses(this.blendFrom, targetPose, amount));
      this.rig.setFace(
        MotionInterpolator.blendFace(this.blendFaceFrom, frame.face, amount),
      );
      if (amount >= 1) {
        this.blendFrom = null;
        this.blendFaceFrom = null;
        this.blendDuration = 0;
      }
    } else {
      this.rig.setPose(frame.joints);
      this.rig.setFace(frame.face);
    }
  }

  private currentTime(now: number): number {
    return this.timelineAtStart + ((now - this.startedAt) / 1000) * this.speed;
  }
}

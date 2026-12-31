import { useCallback, useRef, useState } from "react";
import AnimationControls from "./components/AnimationControls";
import AvatarViewer from "./components/AvatarViewer";
import LessonExperience from "./components/LessonExperience";
import TextInput from "./components/TextInput";
import VideoExporter from "./components/VideoExporter";
import { MotionPlayer } from "./engine/MotionPlayer";
import { technicalArmWave } from "./engine/technicalDemoMotion";
import { validateMotion } from "./engine/validation";
import type { MotionClip, PlaybackStatus } from "./engine/types";
import type { AvatarRig } from "./engine/AvatarRig";
import { generateMotion } from "./services/api";

export default function App() {
  const rigRef = useRef<AvatarRig | null>(null);
  const playerRef = useRef<MotionPlayer | null>(null);
  const activeMotionRef = useRef<MotionClip | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>("idle");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    "No verified ISL translations are installed. Unsupported text will not be converted into a guessed sign.",
  );
  const [messageKind, setMessageKind] = useState<"info" | "error">("info");
  const [currentMotion, setCurrentMotion] = useState<MotionClip | null>(null);

  const onAvatarReady = useCallback((
    rig: AvatarRig | null,
    player: MotionPlayer | null,
    avatarCanvas: HTMLCanvasElement | null,
  ) => {
    rigRef.current = rig;
    playerRef.current = player;
    setCanvas(avatarCanvas);
    if (player && activeMotionRef.current) {
      player.load(activeMotionRef.current);
      player.setSpeed(playbackSpeed);
      player.setLoop(loop);
    }
  }, [loop, playbackSpeed]);

  const onPlaybackStatus = useCallback((status: PlaybackStatus) => {
    setPlaybackStatus(status);
  }, []);

  function loadMotion(motion: MotionClip): void {
    if (!validateMotion(motion)) {
      setMessage("Motion JSON failed validation; it was not applied to the avatar.");
      setMessageKind("error");
      return;
    }
    activeMotionRef.current = motion;
    setCurrentMotion(motion);
    if (playerRef.current) {
      playerRef.current.load(motion);
      playerRef.current.setSpeed(playbackSpeed);
      playerRef.current.setLoop(loop);
    }
    setPlaybackStatus("idle");
  }

  function clearMotion(): void {
    activeMotionRef.current = null;
    setCurrentMotion(null);
    playerRef.current?.reset();
    setPlaybackStatus("idle");
  }

  async function submitText(text: string): Promise<void> {
    clearMotion();
    setBusy(true);
    setMessageKind("info");
    setMessage("Checking for an exact, signer-verified translation locally…");
    try {
      const result = await generateMotion(text);
      setMessage(result.message);
      setMessageKind("info");
      if (result.status === "generated" && result.motion) {
        loadMotion(result.motion);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The local generation service failed.");
      setMessageKind("error");
    } finally {
      setBusy(false);
    }
  }

  function play(): void {
    try {
      playerRef.current?.play();
      setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Load a motion before playing.");
      setMessageKind("error");
    }
  }

  function pause(): void {
    playerRef.current?.pause();
    setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
  }

  function resume(): void {
    playerRef.current?.resume();
    setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
  }

  function reset(): void {
    playerRef.current?.reset();
    setPlaybackStatus("idle");
  }

  function changeSpeed(speed: number): void {
    setPlaybackSpeed(speed);
    playerRef.current?.setSpeed(speed);
  }

  function changeLoop(nextLoop: boolean): void {
    setLoop(nextLoop);
    playerRef.current?.setLoop(nextLoop);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <span aria-hidden="true" className="brand-mark">g</span>
          <div>
            <p className="eyebrow">LEARN VISUALLY · SIGN INCLUSIVELY</p>
            <h1>Gyaan Ruchi</h1>
            <p className="subtitle">
              Class 8 science, made more visual with room for signer-reviewed ISL.
            </p>
          </div>
        </div>
        <div className="header-actions">
          <span className="local-badge"><span aria-hidden="true" />LOCAL-FIRST PROTOTYPE</span>
          <a className="header-lesson-link" href="#lesson-title">
            Jump to lesson <span aria-hidden="true">↘</span>
          </a>
        </div>
      </header>

      <LessonExperience />

      <details className="prototype-lab">
        <summary>
          <span>
            <strong>Prototype lab: 3D avatar and motion tools</strong>
            <small>Technical demo only — this is not an ISL lesson or translation.</small>
          </span>
        </summary>
        <div className="workspace">
          <aside className="sidebar">
            <TextInput busy={busy} onSubmit={submitText} />
            <div className={`translation-message ${messageKind}`} aria-live="polite" role={messageKind === "error" ? "alert" : "status"}>
              <strong>{messageKind === "error" ? "Unable to generate" : "Translation status"}</strong>
              <span>{message}</span>
            </div>
            <section className="demo-card">
              <div className="demo-card-heading">
                <span className="demo-icon" aria-hidden="true">↗</span>
                <div>
                  <h2>Test the 3D motion system</h2>
                  <p>Technical animation only — not an ISL sign</p>
                </div>
              </div>
              <button className="demo-button" onClick={() => {
                loadMotion(technicalArmWave);
                setMessage("Technical arm-wave demo loaded. This is not a translation and is not valid ISL.");
                setMessageKind("info");
              }} type="button">
                Load technical arm-wave demo
              </button>
            </section>

            <AnimationControls
              loop={loop}
              onLoopChange={changeLoop}
              onPause={pause}
              onPlay={play}
              onReset={reset}
              onResume={resume}
              onSpeedChange={changeSpeed}
              speed={playbackSpeed}
              status={playbackStatus}
            />
            <VideoExporter canvas={canvas} />
            {currentMotion && (
              <p className="motion-caption">
                Current motion: <strong>{currentMotion.gloss}</strong>
                {currentMotion.classification === "technical-demo" && " · technical demo, not ISL"}
                {currentMotion.classification === "verified-isl" && currentMotion.reviewed_by &&
                  ` · reviewed by ${currentMotion.reviewed_by}`}
              </p>
            )}
          </aside>

          <section className="avatar-column">
            <div className="avatar-heading">
              <div>
                <h2>Avatar preview</h2>
                <p>Neutral pose · articulated shoulders, elbows, wrists, fingers, hips, knees and ankles</p>
              </div>
              <span className="pose-tag">3D VIEW</span>
            </div>
            <AvatarViewer onPlaybackStatus={onPlaybackStatus} onReady={onAvatarReady} />
          </section>
        </div>
      </details>

      <footer className="app-footer">
        Lesson text is a prototype draft. Sign videos, ISL glosses, and signing feedback require
        appropriate content and Deaf educator review.
      </footer>
    </main>
  );
}

import { useCallback, useRef, useState } from "react";
import type { AvatarRig } from "../engine/AvatarRig";
import { MotionPlayer } from "../engine/MotionPlayer";
import { validateMotion } from "../engine/validation";
import type { MotionClip, PlaybackStatus } from "../engine/types";
import { generateMotion } from "../services/api";
import AnimationControls from "./AnimationControls";
import AvatarViewer from "./AvatarViewer";
import VideoExporter from "./VideoExporter";

export default function LessonSigner() {
  const playerRef = useRef<MotionPlayer | null>(null);
  const activeMotionRef = useRef<MotionClip | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    "The avatar will animate only when this exact sentence has signer-reviewed ISL motion data.",
  );
  const [messageKind, setMessageKind] = useState<"info" | "error">("info");
  const [currentMotion, setCurrentMotion] = useState<MotionClip | null>(null);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>("idle");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [loop, setLoop] = useState(false);

  const onAvatarReady = useCallback((
    _rig: AvatarRig | null,
    player: MotionPlayer | null,
    avatarCanvas: HTMLCanvasElement | null,
  ) => {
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

  function clearMotion() {
    activeMotionRef.current = null;
    setCurrentMotion(null);
    playerRef.current?.reset();
    setPlaybackStatus("idle");
  }

  function loadMotion(motion: MotionClip) {
    if (motion.classification !== "verified-isl" || !validateMotion(motion)) {
      setMessage("The local service did not return a valid, signer-reviewed ISL motion. Nothing was played.");
      setMessageKind("error");
      return;
    }
    activeMotionRef.current = motion;
    setCurrentMotion(motion);
    playerRef.current?.load(motion);
    playerRef.current?.setSpeed(playbackSpeed);
    playerRef.current?.setLoop(loop);
    setPlaybackStatus("idle");
  }

  async function submitText() {
    const sentence = text.trim();
    if (!sentence || busy) return;

    clearMotion();
    setBusy(true);
    setMessageKind("info");
    setMessage("Checking locally for an exact, signer-reviewed translation and motion…");
    try {
      const result = await generateMotion(sentence);
      setMessage(result.message);
      if (result.status === "generated" && result.motion) {
        loadMotion(result.motion);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The local ISL generation service failed.");
      setMessageKind("error");
    } finally {
      setBusy(false);
    }
  }

  function play() {
    try {
      playerRef.current?.play();
      setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The verified motion could not be played.");
      setMessageKind("error");
    }
  }

  function pause() {
    playerRef.current?.pause();
    setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
  }

  function resume() {
    playerRef.current?.resume();
    setPlaybackStatus(playerRef.current?.getPlaybackStatus() ?? "idle");
  }

  function reset() {
    playerRef.current?.reset();
    setPlaybackStatus("idle");
  }

  function changeSpeed(speed: number) {
    setPlaybackSpeed(speed);
    playerRef.current?.setSpeed(speed);
  }

  function changeLoop(nextLoop: boolean) {
    setLoop(nextLoop);
    playerRef.current?.setLoop(nextLoop);
  }

  return (
    <section aria-label="Text to ISL avatar" className="signer-workspace">
      <div className="signer-tools">
        <label htmlFor="signer-text">English text</label>
        <textarea
          id="signer-text"
          maxLength={300}
          onChange={(event) => setText(event.currentTarget.value)}
          placeholder="For example: Helpful bacteria in warm milk help curd form."
          rows={4}
          value={text}
        />
        <div className="signer-submit-row">
          <span>{text.length}/300</span>
          <button disabled={busy || !text.trim()} onClick={() => void submitText()} type="button">
            {busy ? "Checking…" : "Generate ISL animation"}
          </button>
        </div>
        <p className="signer-privacy-note">
          Text is sent only to the local prototype service. No external AI API is used.
        </p>
        <div
          aria-live="polite"
          className={`translation-message ${messageKind}`}
          role={messageKind === "error" ? "alert" : "status"}
        >
          <strong>{currentMotion ? "Signer-reviewed motion" : "Translation status"}</strong>
          <span>{message}</span>
        </div>
        {currentMotion && (
          <>
            <p className="signer-gloss">
              ISL gloss: <strong>{currentMotion.gloss}</strong>
            </p>
            <p className="signer-review">
              Motion reviewed by {currentMotion.reviewed_by}. This exact match is not a general
              English-to-ISL translator.
            </p>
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
          </>
        )}
        {!currentMotion && (
          <p className="signer-empty-note">
            No verified ISL animations are installed yet. The avatar stays in a neutral pose when
            text has no reviewed match.
          </p>
        )}
        <VideoExporter canvas={canvas} />
      </div>

      <div className={currentMotion ? "signer-avatar has-motion" : "signer-avatar"}>
        <div className="signer-avatar-heading">
          <div>
            <h4>3D signing avatar</h4>
            <p>{currentMotion ? "Playing reviewed motion" : "Waiting for verified sign data"}</p>
          </div>
          <span aria-hidden="true" className="avatar-status-dot" />
        </div>
        <AvatarViewer onPlaybackStatus={onPlaybackStatus} onReady={onAvatarReady} />
      </div>
    </section>
  );
}

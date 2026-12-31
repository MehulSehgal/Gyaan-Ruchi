import { useCallback, useRef, useState } from "react";
import type { AvatarRig } from "../engine/AvatarRig";
import { MotionPlayer } from "../engine/MotionPlayer";
import { validateMotion } from "../engine/validation";
import type { MotionClip, PlaybackStatus } from "../engine/types";
import { generateMotion, type GenerationResult } from "../services/api";
import AnimationControls from "./AnimationControls";
import AvatarViewer from "./AvatarViewer";
import VideoExporter from "./VideoExporter";

interface LessonSignerProps {
  initialText: string;
  sampleMotionEnabled: boolean;
}

export default function LessonSigner({
  initialText,
  sampleMotionEnabled,
}: LessonSignerProps) {
  const playerRef = useRef<MotionPlayer | null>(null);
  const activeMotionRef = useRef<MotionClip | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    "Only exact reviewed translations or clearly labelled local research previews can animate.",
  );
  const [messageKind, setMessageKind] = useState<"info" | "error">("info");
  const [currentMotion, setCurrentMotion] = useState<MotionClip | null>(null);
  const [captionText, setCaptionText] = useState("");
  const [researchSource, setResearchSource] = useState<GenerationResult["source"]>(null);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>("idle");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [loop, setLoop] = useState(true);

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
      player.play();
    }
  }, [loop, playbackSpeed]);

  const onPlaybackStatus = useCallback((status: PlaybackStatus) => {
    setPlaybackStatus(status);
  }, []);

  function clearMotion() {
    activeMotionRef.current = null;
    setCurrentMotion(null);
    setCaptionText("");
    setResearchSource(null);
    playerRef.current?.reset();
    setPlaybackStatus("idle");
  }

  function loadMotion(motion: MotionClip, sentence: string) {
    if (
      (motion.classification !== "verified-isl" &&
        motion.classification !== "source-derived-unverified") ||
      !validateMotion(motion)
    ) {
      setMessage("The local service did not return a supported sign motion. Nothing was played.");
      setMessageKind("error");
      return;
    }
    activeMotionRef.current = motion;
    setCurrentMotion(motion);
    setCaptionText(sentence.trim().replace(/\s+/g, " "));
    const player = playerRef.current;
    if (player) {
      player.load(motion);
      player.setSpeed(playbackSpeed);
      player.setLoop(loop);
      player.play();
      setPlaybackStatus(player.getPlaybackStatus());
    } else {
      setPlaybackStatus("idle");
    }
  }

  async function submitText(sentence = text.trim()) {
    sentence = sentence.trim();
    if (!sentence || busy) return;

    setText(sentence);
    clearMotion();
    setBusy(true);
    setMessageKind("info");
    setMessage("Checking locally for an exact reviewed translation or research sample…");
    try {
      const result = await generateMotion(sentence);
      setMessage(result.message);
      setResearchSource(result.status === "research-demo" ? result.source ?? null : null);
      if (
        (result.status === "generated" || result.status === "research-demo") &&
        result.motion
      ) {
        loadMotion(result.motion, sentence);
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
        <div className="signer-tools-heading">
          <span aria-hidden="true" className="signer-tools-icon">✳</span>
          <div>
            <label htmlFor="signer-text">
              {sampleMotionEnabled ? "What should the avatar sign?" : "English chapter summary"}
            </label>
            <p>
              {sampleMotionEnabled
                ? "Try a phrase or preview this prototype's research sample."
                : "Chapter summary · English, not an ISL translation."}
            </p>
          </div>
        </div>
        <textarea
          id="signer-text"
          maxLength={300}
          onChange={(event) => {
            if (sampleMotionEnabled) setText(event.currentTarget.value);
          }}
          placeholder="Enter a short English phrase"
          readOnly={!sampleMotionEnabled}
          rows={4}
          value={text}
        />
        {sampleMotionEnabled ? (
          <div className="signer-submit-row">
            <span>{text.length}/300</span>
            <button disabled={busy || !text.trim()} onClick={() => void submitText()} type="button">
              {busy ? "Checking…" : "Generate ISL animation"}
            </button>
          </div>
        ) : (
          <p className="motion-unavailable">
            Chapter-specific sign motion is not available yet.
          </p>
        )}
        {sampleMotionEnabled && (
          <button
            className="sample-motion-button"
            disabled={busy}
            onClick={() => void submitText("hello how are you")}
            type="button"
          >
            <span aria-hidden="true">▶</span> Preview unverified sample motion
          </button>
        )}
        <p className="signer-privacy-note">
          Text is sent only to the local prototype service. No external AI API is used.
        </p>
        <div
          aria-live="polite"
          className={`translation-message ${messageKind}`}
          role={messageKind === "error" ? "alert" : "status"}
        >
          <strong>
            {currentMotion?.classification === "verified-isl"
              ? "Signer-reviewed motion"
              : currentMotion
                ? "Research preview · unverified"
                : "Translation status"}
          </strong>
          <span>{message}</span>
        </div>
        {currentMotion && (
          <>
            {currentMotion.classification === "verified-isl" ? (
              <p className="signer-review">
                Motion reviewed by {currentMotion.reviewed_by}. This exact match is not a general
                English-to-ISL translator.
              </p>
            ) : researchSource && (
              <p className="signer-review">
                {researchSource.attribution} · {researchSource.license}. The avatar motion was
                retargeted locally and has not been reviewed; facial grammar is not animated.
                {" "}
                <a href={researchSource.url} rel="noreferrer" target="_blank">Dataset source</a>
              </p>
            )}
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
            {sampleMotionEnabled
              ? "The exact local research sample is “hello how are you.” Other unsupported text leaves the avatar neutral; this sample is not a verified ISL translation."
              : "No signer-reviewed motion is installed for this chapter. The avatar remains neutral instead of guessing signs."}
          </p>
        )}
        <VideoExporter canvas={canvas} />
      </div>

      <div className={
        currentMotion?.classification === "verified-isl"
          ? "signer-avatar has-motion"
          : currentMotion
            ? "signer-avatar has-research-motion"
            : "signer-avatar"
      }>
        <div className="signer-avatar-heading">
          <div>
            <h4>3D signing avatar</h4>
            <p>
              {currentMotion?.classification === "verified-isl"
                ? "Playing reviewed motion"
                : currentMotion
                  ? "Playing unverified source-derived motion"
                  : "Waiting for sign data"}
            </p>
          </div>
          <span aria-hidden="true" className="avatar-status-dot" />
        </div>
        <AvatarViewer onPlaybackStatus={onPlaybackStatus} onReady={onAvatarReady} />
        <section aria-label="Avatar captions" aria-live="polite" className="avatar-caption">
          <div className="avatar-caption-heading">
            <span aria-hidden="true">CC</span>
            <div>
              <strong>What the avatar is saying</strong>
              <small>English caption</small>
            </div>
          </div>
          <p className="avatar-caption-text">
            {currentMotion
              ? captionText
              : text.trim()
                ? "No matching sign motion is available for this phrase."
                : "Enter a phrase or preview the sample to see its caption."}
          </p>
          {currentMotion && (
            <p className="avatar-caption-gloss">
              ISL gloss <span>{currentMotion.gloss}</span>
            </p>
          )}
        </section>
      </div>
    </section>
  );
}

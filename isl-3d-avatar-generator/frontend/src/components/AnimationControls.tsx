import type { PlaybackStatus } from "../engine/types";

interface AnimationControlsProps {
  status: PlaybackStatus;
  speed: number;
  loop: boolean;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onSpeedChange: (speed: number) => void;
  onLoopChange: (loop: boolean) => void;
}

export default function AnimationControls({
  status,
  speed,
  loop,
  onPlay,
  onPause,
  onResume,
  onReset,
  onSpeedChange,
  onLoopChange,
}: AnimationControlsProps) {
  return (
    <section aria-label="Animation controls" className="control-panel">
      <div className="button-row">
        {status === "playing" ? (
          <button onClick={onPause} type="button">Pause</button>
        ) : status === "paused" ? (
          <button onClick={onResume} type="button">Resume</button>
        ) : (
          <button onClick={onPlay} type="button">Play</button>
        )}
        <button className="secondary-button" onClick={onReset} type="button">Reset</button>
      </div>
      <div className="setting-row">
        <label htmlFor="playback-speed">Speed <strong>{speed.toFixed(2)}×</strong></label>
        <input
          id="playback-speed"
          max={2}
          min={0.25}
          onChange={(event) => onSpeedChange(Number(event.currentTarget.value))}
          step={0.25}
          type="range"
          value={speed}
        />
      </div>
      <label className="check-row">
        <input checked={loop} onChange={(event) => onLoopChange(event.currentTarget.checked)} type="checkbox" />
        Loop animation
      </label>
      <p aria-live="polite" className="status-line">Playback: {status}</p>
    </section>
  );
}

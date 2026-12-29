import { useEffect, useRef, useState } from "react";

interface VideoExporterProps {
  canvas: HTMLCanvasElement | null;
}

function supportedVideoType(): string | null {
  if (!window.MediaRecorder || typeof MediaRecorder.isTypeSupported !== "function") return null;
  return ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]
    .find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

export default function VideoExporter({ canvas }: VideoExporterProps) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [extension, setExtension] = useState("webm");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const downloadUrlRef = useRef("");

  useEffect(() => () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
  }, []);

  function clearDownload() {
    if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
    downloadUrlRef.current = "";
    setDownloadUrl("");
  }

  function startRecording() {
    setError("");
    if (!canvas || typeof canvas.captureStream !== "function") {
      setError("Avatar canvas capture is unavailable in this browser.");
      return;
    }
    const mimeType = supportedVideoType();
    if (!mimeType) {
      setError("This browser cannot encode a WebM or MP4 recording.");
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 });
      const actualType = recorder.mimeType || mimeType;
      chunksRef.current = [];
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      });
      recorder.addEventListener("error", () => {
        setError("The browser could not record the avatar canvas.");
        setRecording(false);
      }, { once: true });
      recorder.addEventListener("stop", () => {
        const blob = new Blob(chunksRef.current, { type: actualType });
        if (blob.size === 0) {
          setError("The recording is empty. Try recording while the avatar is visible.");
        } else {
          clearDownload();
          const url = URL.createObjectURL(blob);
          downloadUrlRef.current = url;
          setDownloadUrl(url);
          setExtension(actualType.startsWith("video/mp4") ? "mp4" : "webm");
        }
        setRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }, { once: true });
      streamRef.current = stream;
      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      clearDownload();
    } catch (captureError) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError(captureError instanceof Error ? captureError.message : "Could not start video recording.");
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  return (
    <section aria-label="Video export" className="export-panel">
      <h3>Record avatar animation</h3>
      <p>Records the visible 3D canvas locally. No camera or external video service is used.</p>
      <div className="button-row">
        {recording ? (
          <button className="danger-button" onClick={stopRecording} type="button">Stop and prepare download</button>
        ) : (
          <button className="secondary-button" disabled={!canvas} onClick={startRecording} type="button">
            Start recording
          </button>
        )}
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      {downloadUrl && (
        <a className="download-link" download={`isl-avatar-animation.${extension}`} href={downloadUrl}>
          Download {extension.toUpperCase()} video
        </a>
      )}
    </section>
  );
}

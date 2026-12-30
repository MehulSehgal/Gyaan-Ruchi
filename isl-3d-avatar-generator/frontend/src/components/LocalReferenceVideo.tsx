import { useEffect, useRef, useState } from "react";

interface LocalReference {
  name: string;
  url: string;
}

export default function LocalReferenceVideo() {
  const [reference, setReference] = useState<LocalReference | null>(null);
  const [label, setLabel] = useState("");
  const [attribution, setAttribution] = useState("");
  const [error, setError] = useState("");
  const referenceUrl = useRef("");

  useEffect(() => () => {
    if (referenceUrl.current) URL.revokeObjectURL(referenceUrl.current);
  }, []);

  function chooseVideo(file: File | undefined): void {
    setError("");
    if (!file) return;
    const isVideo = file.type.startsWith("video/")
      || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
    if (!isVideo) {
      setError("Choose a video file, such as MP4 or WebM.");
      return;
    }

    try {
      const nextUrl = URL.createObjectURL(file);
      if (referenceUrl.current) URL.revokeObjectURL(referenceUrl.current);
      referenceUrl.current = nextUrl;
      setReference({ name: file.name, url: nextUrl });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not open this local video.");
    }
  }

  function clearVideo(): void {
    if (referenceUrl.current) URL.revokeObjectURL(referenceUrl.current);
    referenceUrl.current = "";
    setReference(null);
    setLabel("");
    setAttribution("");
    setError("");
  }

  return (
    <section aria-label="Local sign reference video" className="local-reference-panel">
      <div className="local-reference-heading">
        <div>
          <h3>Play a licensed sign reference</h3>
          <p>Choose a clip on this device to view the recorded sign.</p>
        </div>
        {reference && (
          <button className="text-button" onClick={clearVideo} type="button">
            Clear clip
          </button>
        )}
      </div>
      <p className="privacy-note">
        The video stays in your browser and is not uploaded. It is a source recording, not an
        English translation or an animation of the 3D avatar.
      </p>
      <label className="reference-file-picker">
        {reference ? "Choose another video" : "Choose local video"}
        <input
          accept="video/*,.mp4,.webm,.mov,.m4v"
          aria-label="Choose local sign reference video"
          onChange={(event) => {
            chooseVideo(event.currentTarget.files?.[0]);
            event.currentTarget.value = "";
          }}
          type="file"
        />
      </label>
      {reference && (
        <>
          <video
            aria-label="Local sign reference video"
            className="reference-video"
            controls
            playsInline
            preload="metadata"
            src={reference.url}
          />
          <p className="reference-filename">{reference.name}</p>
          <label className="reference-field">
            Clip label (optional)
            <input
              onChange={(event) => setLabel(event.currentTarget.value)}
              placeholder="For example, the word shown by the signer"
              type="text"
              value={label}
            />
          </label>
          <label className="reference-field">
            Source and license attribution (optional)
            <input
              onChange={(event) => setAttribution(event.currentTarget.value)}
              placeholder="Dataset, creator, and license"
              type="text"
              value={attribution}
            />
          </label>
          <p className="reference-disclaimer">
            {label.trim() ? `Your label: ${label.trim()}. ` : ""}
            {attribution.trim() ? `Attribution: ${attribution.trim()}. ` : ""}
            Labels and attribution are notes you provide; the app does not verify the sign.
          </p>
        </>
      )}
      {error && <p className="error-message" role="alert">{error}</p>}
    </section>
  );
}

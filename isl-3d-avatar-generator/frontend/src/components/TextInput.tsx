import { useState, type FormEvent } from "react";

interface TextInputProps {
  busy: boolean;
  onSubmit: (text: string) => Promise<void>;
}

export default function TextInput({ busy, onSubmit }: TextInputProps) {
  const [text, setText] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sentence = text.trim();
    if (sentence) await onSubmit(sentence);
  }

  return (
    <form className="text-input" onSubmit={submit}>
      <label htmlFor="english-text">English text</label>
      <textarea
        id="english-text"
        maxLength={300}
        onChange={(event) => setText(event.currentTarget.value)}
        placeholder="Try a phrase such as “Hello”"
        rows={3}
        value={text}
      />
      <div className="text-input-footer">
        <span>{text.length}/300 characters</span>
        <button disabled={busy || text.trim().length === 0} type="submit">
          {busy ? "Checking…" : "Generate ISL animation"}
        </button>
      </div>
      <p className="field-note">
        Only exact, signer-verified examples can generate an ISL animation. Unsupported text is
        reported clearly; the technical demo is not a sign.
      </p>
    </form>
  );
}

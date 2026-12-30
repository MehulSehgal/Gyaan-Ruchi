import type { MotionClip } from "../engine/types";
import { validateMotion } from "../engine/validation";

export interface GenerationResult {
  status: "generated" | "unsupported";
  message: string;
  gloss: string[] | null;
  motion: MotionClip | null;
}

async function readJson<T>(response: Response): Promise<T> {
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null && "detail" in payload
        ? String(payload.detail)
        : `Request failed with status ${response.status}.`;
    throw new Error(message);
  }
  return payload as T;
}

export async function generateMotion(text: string): Promise<GenerationResult> {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const result = await readJson<GenerationResult>(response);
  if (result.status === "generated" && (!result.motion || !validateMotion(result.motion))) {
    throw new Error("The local service returned an invalid motion clip.");
  }
  if (
    result.status === "generated" &&
    (result.motion?.classification !== "verified-isl" || !result.gloss?.length)
  ) {
    throw new Error("The local service returned motion that is not verified ISL.");
  }
  return result;
}

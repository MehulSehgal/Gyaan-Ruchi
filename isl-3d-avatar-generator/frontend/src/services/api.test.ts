import { afterEach, describe, expect, it, vi } from "vitest";
import { technicalArmWave } from "../engine/technicalDemoMotion";
import { generateMotion } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("generateMotion", () => {
  it("returns unsupported results without claiming an animation was generated", async () => {
    const payload = {
      status: "unsupported",
      message: "No signer-verified translation is available.",
      gloss: null,
      motion: null,
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(payload)));
    vi.stubGlobal("fetch", fetchMock);

    await expect(generateMotion("An unsupported sentence")).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "An unsupported sentence" }),
    });
  });

  it("rejects technical demo motion returned for a sign request", async () => {
    const payload = {
      status: "generated",
      message: "Generated.",
      gloss: ["HELLO"],
      motion: technicalArmWave,
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));

    await expect(generateMotion("Hello")).rejects.toThrow("not verified ISL");
  });

  it("accepts only attributed source-derived motion for a research preview", async () => {
    const payload = {
      status: "research-demo",
      message: "Unverified research preview.",
      gloss: ["hello", "you", "how?"],
      motion: {
        ...technicalArmWave,
        classification: "source-derived-unverified",
      },
      source: {
        dataset: "ISLVT",
        attribution: "Waghmare and Deshpande",
        doi: "10.17632/98mzk82wbb.1",
        license: "CC BY 4.0",
        url: "https://data.mendeley.com/datasets/98mzk82wbb/1",
      },
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));

    await expect(generateMotion("hello how are you")).resolves.toEqual(payload);
  });

  it("rejects technical demo motion mislabeled as a research preview", async () => {
    const payload = {
      status: "research-demo",
      message: "Unverified research preview.",
      gloss: ["hello", "you", "how?"],
      motion: technicalArmWave,
      source: {
        dataset: "ISLVT",
        attribution: "Waghmare and Deshpande",
        doi: "10.17632/98mzk82wbb.1",
        license: "CC BY 4.0",
        url: "https://data.mendeley.com/datasets/98mzk82wbb/1",
      },
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));

    await expect(generateMotion("hello how are you")).rejects.toThrow(
      "invalid ISLVT research preview",
    );
  });
});

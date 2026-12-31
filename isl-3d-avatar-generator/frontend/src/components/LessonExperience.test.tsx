import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateMotion } from "../services/api";
import LessonExperience from "./LessonExperience";

vi.mock("./AvatarViewer", () => ({
  default: () => <section aria-label="3D avatar viewer">Procedural avatar</section>,
}));
vi.mock("../services/api", () => ({ generateMotion: vi.fn() }));

afterEach(cleanup);

describe("LessonExperience", () => {
  it("opens on the crop chapter and makes the existing microorganism chapter selectable", () => {
    render(<LessonExperience />);

    expect(screen.getByRole("navigation", { name: "Chapter menu" })).toBeInTheDocument();
    expect(screen.getByText("2 of 18 chapters ready")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Crop Production and Management/ }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("button", { name: /Microorganisms: Friend and Foe/ }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Synthetic Fibres and Plastics/ }),
    ).toBeDisabled();
    expect(screen.getByRole("region", { name: "3D avatar viewer" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Avatar captions" })).toHaveTextContent(
      "No matching sign motion is available",
    );
    expect(screen.getByRole("textbox", { name: "English chapter summary" })).toHaveValue(
      "Farmers prepare soil, sow healthy seeds, care for crops, and harvest them.",
    );
    expect(screen.getByRole("textbox", { name: "English chapter summary" })).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Generate ISL animation" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Preview unverified sample motion/ })).toBeNull();
  });

  it("teaches crop production through a visual sequence and chapter-specific quiz", () => {
    render(<LessonExperience />);
    const lessonNav = within(screen.getByRole("navigation", { name: "Lesson sections" }));

    fireEvent.click(lessonNav.getByRole("button", { name: /Learn/ }));
    expect(screen.getByText(/Farmers follow several steps/)).toBeInTheDocument();
    fireEvent.click(lessonNav.getByRole("button", { name: /See it/ }));
    expect(screen.getByRole("list", { name: "Crop production stages" })).toBeInTheDocument();
    expect(screen.getByText("Harvest and store")).toBeInTheDocument();
    fireEvent.click(lessonNav.getByRole("button", { name: /Check it/ }));
    expect(screen.getByRole("group", { name: /Why do farmers loosen and turn the soil/ })).toBeInTheDocument();
  });

  it("guides the learner through the lesson and gives retryable quiz feedback", () => {
    render(<LessonExperience />);
    fireEvent.click(screen.getByRole("button", { name: /Microorganisms: Friend and Foe/ }));
    const lessonNav = within(screen.getByRole("navigation", { name: "Lesson sections" }));

    expect(screen.getByRole("heading", { name: "How does milk become curd?" })).toBeInTheDocument();
    fireEvent.click(lessonNav.getByRole("button", { name: /See it/ }));
    expect(screen.getByRole("img", { name: /warm milk with helpful/i })).toBeInTheDocument();
    expect(screen.getByText("2 of 5 sections explored")).toBeInTheDocument();

    fireEvent.click(lessonNav.getByRole("button", { name: /Watch it/ }));
    expect(screen.getByText(/No signer-reviewed ISL clip is bundled/i)).toBeInTheDocument();

    fireEvent.click(lessonNav.getByRole("button", { name: /Sign it/ }));
    expect(screen.getByText(/English, not an ISL gloss/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "I practised this idea" }));
    expect(screen.getByText(/Nice work practising/i)).toBeInTheDocument();
  });

  it("explains incorrect answers and marks the lesson check complete when corrected", () => {
    render(<LessonExperience />);
    fireEvent.click(screen.getByRole("button", { name: /Microorganisms: Friend and Foe/ }));
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Lesson sections" }))
        .getByRole("button", { name: /Check it/ }),
    );

    fireEvent.click(screen.getByLabelText("Removing all the water from the milk"));
    expect(screen.getByText(/Not quite/)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Helpful bacteria growing in the milk"));
    fireEvent.click(screen.getByLabelText("Warmth helps the bacteria grow"));
    expect(screen.getByText("Lesson check complete")).toBeInTheDocument();
  });

  it("shows the 3D avatar and reports unsupported text without pretending it signed", async () => {
    vi.mocked(generateMotion).mockResolvedValue({
      status: "unsupported",
      message: "No signer-verified translation and motion are available for this exact sentence.",
      gloss: null,
      motion: null,
    });
    render(<LessonExperience />);

    fireEvent.click(screen.getByRole("button", { name: /Microorganisms: Friend and Foe/ }));
    const lessonNav = within(screen.getByRole("navigation", { name: "Lesson sections" }));
    fireEvent.click(lessonNav.getByRole("button", { name: /Sign it/ }));
    expect(screen.getByRole("region", { name: "3D avatar viewer" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("What should the avatar sign?"), {
      target: { value: "A new sentence with no verified translation" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate ISL animation" }));

    await waitFor(() =>
      expect(screen.getByText(/No signer-verified translation and motion/)).toBeInTheDocument(),
    );
    expect(screen.getByText(/Other unsupported text leaves the avatar neutral/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Avatar captions" })).toHaveTextContent(
      "No matching sign motion is available",
    );
    expect(generateMotion).toHaveBeenCalledWith("A new sentence with no verified translation");
  });

  it("labels the source-derived research sample as unverified", async () => {
    vi.mocked(generateMotion).mockResolvedValue({
      status: "research-demo",
      message: "Research preview; not reviewed by a Deaf ISL educator.",
      gloss: ["hello", "you", "how?"],
      motion: {
        schema_version: 1,
        gloss: "HELLO YOU HOW",
        classification: "source-derived-unverified",
        fps: 30,
        duration: 0.5,
        frames: [
          { time: 0, joints: {} },
          { time: 0.5, joints: {} },
        ],
      },
      source: {
        dataset: "ISLVT",
        attribution: "Waghmare and Deshpande, ISLVT",
        doi: "10.17632/98mzk82wbb.1",
        license: "CC BY 4.0",
        url: "https://data.mendeley.com/datasets/98mzk82wbb/1",
      },
    });
    render(<LessonExperience />);

    fireEvent.click(screen.getByRole("button", { name: /Microorganisms: Friend and Foe/ }));
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Lesson sections" }))
        .getByRole("button", { name: /Sign it/ }),
    );
    fireEvent.change(screen.getByLabelText("What should the avatar sign?"), {
      target: { value: "hello how are you" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generate ISL animation" }));

    expect(await screen.findByText("Research preview · unverified")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dataset source" })).toHaveAttribute(
      "href",
      "https://data.mendeley.com/datasets/98mzk82wbb/1",
    );
    const avatarCaptions = screen.getByRole("region", { name: "Avatar captions" });
    expect(avatarCaptions).toHaveTextContent("hello how are you");
    expect(avatarCaptions).toHaveTextContent("HELLO YOU HOW");
    fireEvent.change(screen.getByLabelText("What should the avatar sign?"), {
      target: { value: "a different phrase" },
    });
    expect(avatarCaptions).toHaveTextContent("hello how are you");
    expect(avatarCaptions).not.toHaveTextContent("a different phrase");
    expect(screen.getByLabelText("Loop animation")).toBeChecked();
    expect(screen.getByText(/Playing unverified source-derived motion/)).toBeInTheDocument();
    expect(generateMotion).toHaveBeenCalledWith("hello how are you");
  });
});

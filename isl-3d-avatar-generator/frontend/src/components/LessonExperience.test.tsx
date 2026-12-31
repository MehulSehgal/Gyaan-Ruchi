import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateMotion } from "../services/api";
import LessonExperience from "./LessonExperience";

vi.mock("./AvatarViewer", () => ({
  default: () => <section aria-label="3D avatar viewer">Procedural avatar</section>,
}));
vi.mock("../services/api", () => ({ generateMotion: vi.fn() }));

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ words: [] }),
    } as Response),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LessonExperience", () => {
  it("shows the 13-chapter Curiosity library and opens the Invisible Living World", () => {
    render(<LessonExperience />);

    expect(screen.getByRole("navigation", { name: "Chapter menu" })).toBeInTheDocument();
    expect(screen.getByText("1 of 13 chapters ready")).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Chapter menu" })).getAllByRole("button")).toHaveLength(13);
    expect(
      screen.getByRole("button", { name: /The Invisible Living World: Beyond Our Naked Eye/ }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("button", { name: /Exploring the Investigative World of Science/ }),
    ).toBeDisabled();
    expect(screen.getByRole("heading", { level: 2, name: "The Invisible Living World" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "3D avatar viewer" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Avatar captions" })).toHaveTextContent(
      "No matching sign motion is available",
    );
    expect(screen.getByRole("textbox", { name: "What should the avatar sign?" })).toHaveValue(
      "Microorganisms are tiny living things. Some help make food; others can cause disease.",
    );
    expect(screen.getByRole("button", { name: /Preview unverified sample motion/ })).toBeInTheDocument();
  });

  it("shows microorganism visuals and a three-question picture quiz", () => {
    render(<LessonExperience />);
    const lessonNav = within(screen.getByRole("navigation", { name: "Lesson sections" }));

    fireEvent.click(lessonNav.getByRole("button", { name: /Learn/ }));
    expect(screen.getByText(/Microorganisms are tiny living things/)).toBeInTheDocument();
    fireEvent.click(lessonNav.getByRole("button", { name: /See it/ }));
    expect(screen.getByRole("img", { name: "Microscope" })).toBeInTheDocument();
    expect(screen.getByText("Helpful in food")).toBeInTheDocument();
    fireEvent.click(lessonNav.getByRole("button", { name: /Check it/ }));
    expect(screen.getByRole("group", { name: /Which tool helps us see many microorganisms/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /What can yeast help bread dough do/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /Which action helps limit the spread of germs/ })).toBeInTheDocument();
  });

  it("guides the learner through the lesson and gives retryable quiz feedback", () => {
    render(<LessonExperience />);
    const lessonNav = within(screen.getByRole("navigation", { name: "Lesson sections" }));

    expect(screen.getByRole("heading", { level: 2, name: "The Invisible Living World" })).toBeInTheDocument();
    fireEvent.click(lessonNav.getByRole("button", { name: /See it/ }));
    expect(screen.getByRole("img", { name: "Milk and curd" })).toBeInTheDocument();
    expect(screen.getByText("2 of 5 sections explored")).toBeInTheDocument();

    fireEvent.click(lessonNav.getByRole("button", { name: /Watch it/ }));
    expect(screen.getByText(/No signer-reviewed ISL clip is bundled/i)).toBeInTheDocument();

    fireEvent.click(lessonNav.getByRole("button", { name: /Sign it/ }));
    expect(screen.getByText(/Draft word order only/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "I practised this idea" }));
    expect(screen.getByText(/Nice work practising/i)).toBeInTheDocument();
  });

  it("explains incorrect answers and marks the lesson check complete when corrected", () => {
    render(<LessonExperience />);
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Lesson sections" }))
        .getByRole("button", { name: /Check it/ }),
    );

    fireEvent.click(screen.getByRole("radio", { name: /A ruler/ }));
    expect(screen.getByText(/Not quite/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /A microscope/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Rise/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Wash hands with clean water/ }));
    expect(screen.getByText("Lesson check complete")).toBeInTheDocument();
    expect(screen.getByText(/all three answers right/i)).toBeInTheDocument();
  });

  it("shows the 3D avatar and reports unsupported text without pretending it signed", async () => {
    vi.mocked(generateMotion).mockResolvedValue({
      status: "unsupported",
      message: "No signer-verified translation and motion are available for this exact sentence.",
      gloss: null,
      motion: null,
    });
    render(<LessonExperience />);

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

  it("shows a text-only card when no local word motion exists", async () => {
    render(<LessonExperience />);
    const play = await screen.findByRole("button", { name: "Play lesson" });
    await waitFor(() => expect(play).toBeEnabled());
    fireEvent.click(play);

    expect(await screen.findByText("Sign not available")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Avatar captions" })).toHaveTextContent(
      "Microorganisms are tiny living things.",
    );
    expect(screen.getByText(/MICROORGANISM: sign not available/)).toBeInTheDocument();
  });
});

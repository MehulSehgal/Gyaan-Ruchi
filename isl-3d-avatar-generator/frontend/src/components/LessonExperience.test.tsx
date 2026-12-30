import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import LessonExperience from "./LessonExperience";

afterEach(cleanup);

describe("LessonExperience", () => {
  it("guides the learner through the lesson and gives retryable quiz feedback", () => {
    render(<LessonExperience />);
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
    expect(screen.getByRole("status")).toHaveTextContent(/Nice work practising/i);
  });

  it("explains incorrect answers and marks the lesson check complete when corrected", () => {
    render(<LessonExperience />);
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
});

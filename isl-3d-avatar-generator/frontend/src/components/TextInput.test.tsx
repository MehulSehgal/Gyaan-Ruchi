import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TextInput from "./TextInput";

describe("TextInput", () => {
  it("submits trimmed text and does not submit blank input", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TextInput busy={false} onSubmit={onSubmit} />);

    const button = screen.getByRole("button", { name: "Generate ISL animation" });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText("English text"), {
      target: { value: "  Hello  " },
    });
    expect(button).toBeEnabled();
    fireEvent.click(button);

    expect(onSubmit).toHaveBeenCalledWith("Hello");
  });
});

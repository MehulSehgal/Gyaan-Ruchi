import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LocalReferenceVideo from "./LocalReferenceVideo";

describe("LocalReferenceVideo", () => {
  beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  it("plays a selected local video without uploading it", () => {
    const createUrl = vi.fn(() => "blob:local-reference");
    const revokeUrl = vi.fn();
    vi.spyOn(URL, "createObjectURL").mockImplementation(createUrl);
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(revokeUrl);
    const { unmount } = render(<LocalReferenceVideo />);
    const file = new File(["video"], "hello.mp4", { type: "video/mp4" });

    fireEvent.change(screen.getByLabelText("Choose local sign reference video"), {
      target: { files: [file] },
    });

    const panel = screen.getByRole("region", { name: "Local sign reference video" });
    expect(createUrl).toHaveBeenCalledWith(file);
    expect(within(panel).getByLabelText("Local sign reference video")).toHaveAttribute(
      "src",
      "blob:local-reference",
    );
    expect(screen.getByText("hello.mp4")).toBeInTheDocument();
    expect(screen.getByText(/not an English translation/)).toBeInTheDocument();
    expect(within(panel).getByText(/not uploaded/)).toBeInTheDocument();

    unmount();
    expect(revokeUrl).toHaveBeenCalledWith("blob:local-reference");
  });

  it("rejects non-video files and allows clearing a reference", () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:local-reference");
    const revokeUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<LocalReferenceVideo />);

    const panel = screen.getByRole("region", { name: "Local sign reference video" });
    fireEvent.change(within(panel).getByLabelText("Choose local sign reference video"), {
      target: { files: [new File(["text"], "notes.txt", { type: "text/plain" })] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a video file");
    expect(within(panel).queryByLabelText("Local sign reference video")).not.toBeInTheDocument();

    fireEvent.change(within(panel).getByLabelText("Choose local sign reference video"), {
      target: { files: [new File(["video"], "sign.webm", { type: "video/webm" })] },
    });
    fireEvent.click(within(panel).getByRole("button", { name: "Clear clip" }));
    expect(within(panel).queryByLabelText("Local sign reference video")).not.toBeInTheDocument();
    expect(revokeUrl).toHaveBeenCalledWith("blob:local-reference");
  });
});

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ExerciseDonut,
  InsightExplorer,
  MoodHistogram,
  ComparisonBars,
} from "@/features/analytics/components/VisualPatterns";

describe("visual journal patterns", () => {
  it("lets keyboard users inspect a histogram bin without counting missing days", async () => {
    const user = userEvent.setup();
    render(
      <MoodHistogram
        days={[
          { date: "2026-12-01", averageMood: 7.5, averageEnergy: null, journalCount: 2 },
          { date: "2026-12-02", averageMood: null, averageEnergy: null, journalCount: 0 },
        ]}
      />
    );
    expect(screen.getByText("1 recorded days · 1 days without a mood")).toBeVisible();
    const bin = screen.getByRole("button", { name: "Mood 7–<9: 1 days" });
    bin.focus();
    await user.keyboard("{Enter}");
    expect(bin).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 day with an average mood of 7–<9/10")).toBeVisible();
  });
  it("keeps unanswered exercise distinct from no and supports toggling a slice", async () => {
    const user = userEvent.setup();
    render(
      <ExerciseDonut
        exercise={{
          yesCount: 2,
          noCount: 1,
          missingCount: 3,
          averageMoodWhenExercised: 7,
          averageMoodWhenNotExercised: 6,
        }}
      />
    );
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "Exercise: 2 yes, 1 no, 3 not recorded"
    );
    const no = screen.getByRole("button", { name: "No 1" });
    await user.click(no);
    expect(no).toHaveAttribute("aria-pressed", "true");
    await user.click(no);
    expect(no).toHaveAttribute("aria-pressed", "false");
  });
  it("steps through insights without an automatic carousel", async () => {
    const user = userEvent.setup();
    render(
      <InsightExplorer
        insights={[
          { id: "a", kind: "summary", text: "First insight" },
          { id: "b", kind: "summary", text: "Second insight" },
        ]}
      />
    );
    expect(screen.getByRole("button", { name: "Previous insight" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Next insight" }));
    expect(screen.getByText("Second insight")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next insight" })).toBeDisabled();
  });
  it("shows missing comparison averages as unknown, not zero", () => {
    render(
      <ComparisonBars
        label="Mood by sleep"
        rows={[{ label: "Less than 7 hours", value: null, count: 0 }]}
      />
    );
    expect(screen.getByText("Not recorded")).toBeVisible();
    expect(screen.queryByText("0/10")).toBeNull();
  });
});

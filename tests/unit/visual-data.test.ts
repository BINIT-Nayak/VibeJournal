import { describe, expect, it } from "vitest";
import { moodHistogram } from "@/features/analytics/components/visual-data";

describe("daily mood histogram", () => {
  it("counts fractional daily means once and keeps missing days out of bins", () => {
    const values = [1, 2.99, 3, 4.99, 5, 6.99, 7, 8.99, 9, 10, null, NaN, 0, 11];
    expect(
      moodHistogram(values.map((averageMood) => ({ averageMood }))).map((bin) => bin.count)
    ).toEqual([2, 2, 2, 2, 2]);
  });
  it("does not invent a distribution for empty history", () => {
    expect(moodHistogram([{ averageMood: null }]).every((bin) => bin.count === 0)).toBe(true);
  });
});

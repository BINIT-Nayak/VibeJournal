export function moodHistogram(days: Array<{ averageMood: number | null }>) {
  const bins = ["1–<3", "3–<5", "5–<7", "7–<9", "9–10"].map((label) => ({ label, count: 0 }));
  for (const day of days) {
    const mood = day.averageMood;
    if (mood === null || !Number.isFinite(mood) || mood < 1 || mood > 10) continue;
    bins[Math.min(4, Math.floor((mood - 1) / 2))].count++;
  }
  return bins;
}

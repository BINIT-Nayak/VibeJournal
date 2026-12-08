"use client";

import { useState, type CSSProperties } from "react";
import { Activity, Moon, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import type { AnalyticsResponse, AnalyticsInsight } from "../types";
import { moodHistogram } from "./visual-data";
import styles from "./VisualPatterns.module.css";

export function MoodHistogram({ days }: { days: AnalyticsResponse["statistics"]["moodTrend"] }) {
  const bins = moodHistogram(days);
  const [selected, setSelected] = useState<number | null>(null);
  const maximum = Math.max(1, ...bins.map((bin) => bin.count));
  const recorded = bins.reduce((total, bin) => total + bin.count, 0);
  return (
    <section className={styles.card} aria-labelledby="histogram-heading">
      <div className={styles.kicker}>
        <Activity size={16} /> Your mood mix
      </div>
      <h2 id="histogram-heading">Where your days land</h2>
      <p>Daily average mood · select a bar to explore</p>
      <div className={styles.histogram} role="group" aria-label="Histogram of daily average mood">
        {bins.map((bin, index) => (
          <button
            type="button"
            key={bin.label}
            aria-pressed={selected === index}
            aria-label={`Mood ${bin.label}: ${bin.count} days`}
            onClick={() => setSelected(index)}
            className={styles.bin}
          >
            <span className={styles.barTrack}>
              <span
                className={styles.bar}
                style={
                  {
                    "--height": `${(bin.count / maximum) * 100}%`,
                    "--delay": `${index * 70}ms`,
                  } as CSSProperties
                }
              />
              <strong>{bin.count}</strong>
            </span>
            <span>{bin.label}</span>
          </button>
        ))}
      </div>
      <p className={styles.readout} aria-live="polite">
        {selected === null
          ? `${recorded} recorded days · ${days.length - recorded} days without a mood`
          : `${bins[selected].count} ${bins[selected].count === 1 ? "day" : "days"} with an average mood of ${bins[selected].label}/10`}
      </p>
      {!recorded && <p>Add a reflection to start your mood distribution.</p>}
    </section>
  );
}

export function ExerciseDonut({
  exercise,
}: {
  exercise: AnalyticsResponse["statistics"]["exercise"];
}) {
  const groups = [
    { label: "Yes", value: exercise.yesCount, color: "var(--accent-strong)" },
    { label: "No", value: exercise.noCount, color: "var(--brand-lavender)" },
    { label: "Not recorded", value: exercise.missingCount, color: "var(--line)" },
  ];
  const total = groups.reduce((sum, group) => sum + group.value, 0);
  const [active, setActive] = useState<number | null>(null);
  let offset = 0;
  return (
    <section className={styles.card} aria-labelledby="exercise-mix-heading">
      <div className={styles.kicker}>
        <Activity size={16} /> Everyday movement
      </div>
      <h2 id="exercise-mix-heading">Exercise check-ins</h2>
      <p>Reflections with exercise marked yes, no, or unanswered</p>
      <div className={styles.donutLayout}>
        <div className={styles.donut}>
          <svg
            viewBox="0 0 200 200"
            role="img"
            aria-label={`Exercise: ${exercise.yesCount} yes, ${exercise.noCount} no, ${exercise.missingCount} not recorded`}
          >
            <circle cx="100" cy="100" r="76" fill="none" stroke="var(--line)" strokeWidth="23" />
            {groups.map((group, index) => {
              const share = total ? (group.value / total) * 100 : 0;
              const start = offset;
              offset += share;
              return (
                <circle
                  key={group.label}
                  cx="100"
                  cy="100"
                  r="76"
                  fill="none"
                  pathLength="100"
                  stroke={group.color}
                  strokeWidth={active === index ? 29 : 23}
                  strokeDasharray={`${share} ${100 - share}`}
                  strokeDashoffset={-start}
                  transform="rotate(-90 100 100)"
                  className={styles.segment}
                  opacity={active === null || active === index ? 1 : 0.35}
                />
              );
            })}
          </svg>
          <div className={styles.donutCenter} aria-live="polite">
            <strong>{active === null ? total : groups[active].value}</strong>
            <span>{active === null ? "reflections" : groups[active].label}</span>
          </div>
        </div>
        <div className={styles.legend}>
          {groups.map((group, index) => (
            <button
              type="button"
              key={group.label}
              aria-pressed={active === index}
              onClick={() => setActive(active === index ? null : index)}
            >
              <i style={{ background: group.color }} aria-hidden="true" />
              <span>{group.label}</span>
              <strong>{group.value}</strong>
            </button>
          ))}
        </div>
      </div>
      {!total && <p>No check-ins in this period yet.</p>}
    </section>
  );
}

export function ComparisonBars({
  rows,
  label,
}: {
  rows: Array<{ label: string; value: number | null; count: number }>;
  label: string;
}) {
  return (
    <div className={styles.comparison} role="group" aria-label={label}>
      {rows.map((row) => (
        <div key={row.label} className={styles.comparisonRow}>
          <div>
            <span>{row.label}</span>
            <strong>{row.value === null ? "Not recorded" : `${row.value}/10`}</strong>
          </div>
          <div className={styles.track} aria-hidden="true">
            <span style={{ width: `${(row.value ?? 0) * 10}%` }} />
          </div>
          <small>
            {row.count} {row.count === 1 ? "day" : "days"}
          </small>
        </div>
      ))}
    </div>
  );
}

export function InsightExplorer({ insights }: { insights: AnalyticsInsight[] }) {
  const [index, setIndex] = useState(0);
  const current = Math.min(index, Math.max(0, insights.length - 1));
  return (
    <section
      className={`${styles.card} ${styles.insight}`}
      aria-labelledby="personal-insights-heading"
    >
      <div className={styles.kicker}>
        <Sparkles size={16} /> A little perspective
      </div>
      <h2 id="personal-insights-heading">Personal insights</h2>
      <div className={styles.insightText} key={insights[current]?.id} aria-live="polite">
        {insights[current]?.text ?? "Your first reflection is the start of your story."}
      </div>
      <div className={styles.insightControls}>
        <span>
          {insights.length ? current + 1 : 0} / {insights.length}
        </span>
        <button
          type="button"
          aria-label="Previous insight"
          disabled={current === 0}
          onClick={() => setIndex(current - 1)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          aria-label="Next insight"
          disabled={current >= insights.length - 1}
          onClick={() => setIndex(current + 1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <p>From your records. Associations do not establish cause and effect.</p>
    </section>
  );
}

export function SleepSnapshot({ sleep }: { sleep: AnalyticsResponse["statistics"]["sleep"] }) {
  const total = sleep.recordedCount + sleep.missingCount;
  return (
    <section className={styles.card}>
      <div className={styles.kicker}>
        <Moon size={16} /> Rest & recharge
      </div>
      <h2>Your recorded sleep</h2>
      <div className={styles.sleepValue}>
        {sleep.average ?? "—"}
        <span>hours on average</span>
      </div>
      <div className={styles.track} aria-hidden="true">
        <span style={{ width: `${total ? (sleep.recordedCount / total) * 100 : 0}%` }} />
      </div>
      <p>
        {sleep.recordedCount} recorded · {sleep.missingCount} unanswered
      </p>
      <p>
        {sleep.minHours === null
          ? "Add sleep when you know it."
          : `Recorded range: ${sleep.minHours}–${sleep.maxHours} hours`}
      </p>
    </section>
  );
}

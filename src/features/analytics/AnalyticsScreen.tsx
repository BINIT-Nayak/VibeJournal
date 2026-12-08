"use client";
import { useState } from "react";
import { WeeklyReflectionPanel } from "@/features/weekly-reflection/WeeklyReflectionPanel";
import Link from "next/link";
import { MoodTrendChart } from "@/features/dashboard/MoodTrendChart";
import { useQuery } from "@tanstack/react-query";
import { analyticsRanges, type AnalyticsResponse } from "./types";
import {
  ComparisonBars,
  ExerciseDonut,
  InsightExplorer,
  MoodHistogram,
  SleepSnapshot,
} from "./components/VisualPatterns";
import styles from "@/features/dashboard/DashboardScreen.module.css";
import pageStyles from "./AnalyticsScreen.module.css";

export function AnalyticsScreen({ userId }: { userId: string }) {
  const [days, setDays] = useState("30");
  const [metric, setMetric] = useState<"mood" | "energy">("mood");
  const { data, isPending, error, refetch, isFetching } = useQuery({
    queryKey: ["analytics", userId, days],
    queryFn: async ({ signal }): Promise<AnalyticsResponse> => {
      const response = await fetch(`/api/analytics?days=${days}`, { signal, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not load analytics.");
      return result;
    },
    retry: false,
    staleTime: 0,
  });
  return (
    <section className={`${styles.dashboard} ${pageStyles.page}`}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>YOUR REFLECTIONS, IN CONTEXT</p>
          <h1>Your patterns over time</h1>
          <p>See your mood, movement and rest at a glance.</p>
        </div>
        <label className={pageStyles.range}>
          Date range{" "}
          <select value={days} onChange={(event) => setDays(event.target.value)}>
            {analyticsRanges.map((value) => (
              <option key={value} value={value}>
                Last {value} days
              </option>
            ))}
          </select>
        </label>
      </header>
      {isPending ? (
        <div className={pageStyles.loading} role="status">
          Drawing your patterns…
        </div>
      ) : error ? (
        <div role="alert">
          <p>{error.message}</p>
          <button disabled={isFetching} onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : (
        data && (
          <div key={days} className={pageStyles.content}>
            <p className={pageStyles.period}>
              {data.period.startDate} – {data.period.endDate} · UTC · {data.statistics.journalCount}{" "}
              reflections
            </p>
            {data.statistics.journalCount === 0 ? (
              <section className={styles.checkIn} aria-labelledby="analytics-empty-heading">
                <div>
                  <h2 id="analytics-empty-heading">Every pattern starts with a reflection</h2>
                  <p>No entries in this range yet. Write about today or explore a longer range.</p>
                  <Link className={styles.primary} href="/journal/new">
                    Write a reflection
                  </Link>
                  {days !== "90" && (
                    <button type="button" onClick={() => setDays("90")}>
                      Explore the last 90 days
                    </button>
                  )}
                </div>
              </section>
            ) : (
              data.statistics.moodTrend.filter((day) => day.journalCount > 0).length < 5 && (
                <div className={pageStyles.growing}>
                  <strong>Your history is taking shape</strong>
                  <span>A few reflections are a beginning, not a reliable pattern yet.</span>
                </div>
              )
            )}
            <dl className={styles.stats}>
              {[
                ["Average mood", data.statistics.mood.average, "/10"],
                ["Average energy", data.statistics.energy.average, "/10"],
                ["Average sleep", data.statistics.sleep.average, " hrs"],
                ["Reflections", data.statistics.journalCount, ""],
              ].map(([label, value, suffix]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {value == null ? (
                      <span className={styles.noValue}>Not recorded</span>
                    ) : (
                      `${value}${suffix}`
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <div className={pageStyles.heroGrid}>
              <section className={`${styles.panel} ${pageStyles.canvas}`}>
                <div className={pageStyles.sectionHeading}>
                  <div>
                    <span className={pageStyles.kicker}>THE BIG PICTURE</span>
                    <h2>Mood trend</h2>
                  </div>
                  <span className={pageStyles.pill}>1–10 scale</span>
                </div>
                <p>Hover or focus the chart to explore. Gaps are unrecorded days.</p>
                <MoodTrendChart days={data.statistics.moodTrend} />
              </section>
              <InsightExplorer insights={data.insights} />
            </div>
            <div className={pageStyles.grid}>
              <MoodHistogram days={data.statistics.moodTrend} />
              <ExerciseDonut exercise={data.statistics.exercise} />
            </div>
            <div className={pageStyles.grid}>
              <section className={styles.panel} aria-labelledby="sleep-comparison-heading">
                <span className={pageStyles.kicker}>REST & MOOD</span>
                <h2 id="sleep-comparison-heading">Mood and sleep</h2>
                <ComparisonBars
                  label="Average mood by sleep duration"
                  rows={[
                    {
                      label: "At least 7 hours",
                      value: data.sleepComparison.atLeast7Hours.averageMood,
                      count: data.sleepComparison.atLeast7Hours.sampleSize,
                    },
                    {
                      label: "Less than 7 hours",
                      value: data.sleepComparison.lessThan7Hours.averageMood,
                      count: data.sleepComparison.lessThan7Hours.sampleSize,
                    },
                  ]}
                />
                <p>
                  {data.sleepComparison.status === "insufficient_data"
                    ? "Not enough data to compare yet · needs 5 days in each group."
                    : "Observed averages, not evidence that sleep caused a change."}
                </p>
                <details className={pageStyles.details}>
                  <summary>How this comparison works</summary>
                  <p>{data.sleepComparison.summary}</p>
                  <p>
                    Each UTC day counts once. Sleep records within a day are averaged.{" "}
                    {data.sleepComparison.excludedDaysWithoutSleep} days without sleep data
                    excluded.
                  </p>
                </details>
              </section>
              <section className={styles.panel} aria-labelledby="exercise-comparison-heading">
                <div className={pageStyles.sectionHeading}>
                  <span className={pageStyles.kicker}>MOVEMENT & YOU</span>
                  <div
                    className={pageStyles.toggle}
                    role="group"
                    aria-label="Exercise comparison metric"
                  >
                    {(["mood", "energy"] as const).map((value) => (
                      <button
                        type="button"
                        key={value}
                        aria-pressed={metric === value}
                        onClick={() => setMetric(value)}
                      >
                        {value === "mood" ? "Mood" : "Energy"}
                      </button>
                    ))}
                  </div>
                </div>
                <h2 id="exercise-comparison-heading">Mood, energy and exercise</h2>
                <ComparisonBars
                  label={`Average ${metric} by exercise`}
                  rows={[
                    {
                      label: "Exercise days",
                      value: data.exerciseComparison[metric].exercise.average,
                      count: data.exerciseComparison[metric].exercise.sampleSize,
                    },
                    {
                      label: "Non-exercise days",
                      value: data.exerciseComparison[metric].nonExercise.average,
                      count: data.exerciseComparison[metric].nonExercise.sampleSize,
                    },
                  ]}
                />
                <p>
                  {data.exerciseComparison[metric].status === "insufficient_data"
                    ? "Needs 5 recorded days in each group. No conclusion yet."
                    : "Observed averages, not evidence that exercise caused a change."}
                </p>
                <details className={pageStyles.details}>
                  <summary>How this comparison works</summary>
                  <p>{data.exerciseComparison[metric].summary}</p>
                  <p>
                    Each UTC day counts once. Missing energy is excluded from energy averages.{" "}
                    {data.exerciseComparison.excludedDaysWithoutExercise} days without exercise
                    status and {data.exerciseComparison.excludedDaysWithConflictingExercise}{" "}
                    conflicting days excluded.
                  </p>
                </details>
              </section>
            </div>
            <div className={pageStyles.grid}>
              <section className={styles.panel} aria-labelledby="tag-analysis-heading">
                <span className={pageStyles.kicker}>THREADS IN YOUR JOURNAL</span>
                <h2 id="tag-analysis-heading">Top tags and mood</h2>
                {data.statistics.tagFrequency.length ? (
                  <div className={pageStyles.tags}>
                    {data.statistics.tagFrequency.slice(0, 5).map((tag) => (
                      <div key={tag.tag}>
                        <div>
                          <strong>{tag.tag}</strong>
                          <span>{tag.averageMood}/10 mood</span>
                        </div>
                        <meter
                          min={0}
                          max={data.statistics.journalCount}
                          value={tag.entryCount}
                          aria-label={`${tag.tag}: ${tag.entryCount} reflections`}
                        />
                        <small>
                          {tag.entryCount} reflections · {tag.distinctDays} days
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>Keep adding tags. Each needs 5 reflections across 5 days to appear.</p>
                )}
                <details className={`${styles.chartDetails} ${pageStyles.details}`}>
                  <summary>All tag values & methodology</summary>
                  <table>
                    <caption>Average mood by journal tag</caption>
                    <thead>
                      <tr>
                        <th scope="col">Tag</th>
                        <th scope="col">Reflections</th>
                        <th scope="col">Days</th>
                        <th scope="col">Mood</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.statistics.tagFrequency.map((tag) => (
                        <tr key={tag.tag}>
                          <th scope="row">{tag.tag}</th>
                          <td>{tag.entryCount}</td>
                          <td>{tag.distinctDays}</td>
                          <td>{tag.averageMood}/10</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p>
                    At least {data.statistics.tagCriteria.minimumObservations} reflections over{" "}
                    {data.statistics.tagCriteria.minimumDays} UTC days per tag. Up to{" "}
                    {data.statistics.tagCriteria.limit} tags, ordered by frequency. Groups overlap;
                    these averages do not establish causation or significance.
                  </p>
                </details>
              </section>
              <SleepSnapshot sleep={data.statistics.sleep} />
            </div>
            <section className={styles.panel}>
              <details className={pageStyles.details}>
                <summary>Explore associations with mood</summary>
                <p>
                  Requires 10 paired reflections across 5 days. Associations do not establish cause
                  and effect.
                </p>
                {data.correlations.map((item) => (
                  <p key={item.metric}>
                    {item.metric}:{" "}
                    {item.coefficient == null
                      ? item.status === "no_variation"
                        ? "Not enough variation to calculate"
                        : "Not enough data yet"
                      : `r = ${item.coefficient}`}{" "}
                    · {item.sampleCount} paired entries across {item.distinctDays} days
                  </p>
                ))}
              </details>
            </section>
            <WeeklyReflectionPanel userId={userId} />
          </div>
        )
      )}
    </section>
  );
}

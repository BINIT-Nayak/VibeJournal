"use client";

import { useEffect, useId, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardResponse } from "./types";
import { dateLabel } from "./chart-date";
import styles from "./MoodTrendPlot.module.css";

type Point = DashboardResponse["moodTrend"][number];

export function MoodTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: Point }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className={styles.tooltip}>
      <span>{dateLabel(point.date)} · UTC</span>
      <strong>
        {point.averageMood === null ? (
          "Not recorded"
        ) : (
          <>
            {point.averageMood}
            <small> /10</small>
          </>
        )}
      </strong>
      <span>
        {point.journalCount} {point.journalCount === 1 ? "reflection" : "reflections"}
        {point.journalCount > 1 ? " · daily average" : ""}
      </span>
    </div>
  );
}

export function MoodTrendPlot({ days }: { days: DashboardResponse["moodTrend"] }) {
  const gradientId = `mood-fill-${useId().replace(/:/g, "")}`;
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAnimate(!preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const latestIndex = days.findLastIndex((day) => day.averageMood !== null);
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart
        data={days}
        accessibilityLayer
        margin={{ top: 18, right: 16, bottom: 10, left: -24 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.015} />
          </linearGradient>
        </defs>
        <CartesianGrid
          stroke="var(--line)"
          strokeOpacity={0.55}
          strokeDasharray="2 6"
          vertical={false}
        />
        <XAxis
          dataKey="date"
          tickFormatter={(value) => dateLabel(value, days.length <= 7)}
          tick={{ fill: "var(--muted)", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
          minTickGap={38}
          tickMargin={14}
        />
        <YAxis
          domain={[1, 10]}
          ticks={[1, 4, 7, 10]}
          tick={{ fill: "var(--muted)", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          content={<MoodTooltip />}
          cursor={{ stroke: "var(--accent)", strokeDasharray: "4 4", strokeWidth: 1 }}
        />
        <Area
          type="linear"
          dataKey="averageMood"
          name="Daily average mood"
          baseValue={1}
          stroke="var(--accent-strong)"
          strokeWidth={3}
          fill={`url(#${gradientId})`}
          connectNulls={false}
          isAnimationActive={animate}
          animationDuration={850}
          animationEasing="ease-out"
          dot={({
            cx,
            cy,
            index,
            payload,
          }: {
            cx?: number;
            cy?: number;
            index?: number;
            payload?: Point;
          }) => {
            const isolated =
              index !== undefined &&
              days[index - 1]?.averageMood == null &&
              days[index + 1]?.averageMood == null;
            if (
              payload?.averageMood == null ||
              cx === undefined ||
              cy === undefined ||
              (days.length > 14 && index !== latestIndex && !isolated)
            )
              return <g />;
            return (
              <circle
                cx={cx}
                cy={cy}
                r={index === latestIndex ? 5 : 3.5}
                fill="var(--accent-strong)"
                stroke="var(--surface-strong)"
                strokeWidth={2}
              />
            );
          }}
          activeDot={{
            r: 7,
            fill: "var(--accent-strong)",
            stroke: "var(--surface-strong)",
            strokeWidth: 3,
          }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

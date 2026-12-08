import type { DashboardResponse } from "./types";
import styles from "./WeeklyRhythm.module.css";

export function WeeklyRhythm({ days }: { days: DashboardResponse["moodTrend"] }) {
  const recorded = days.filter((day) => day.journalCount > 0).length;
  return (
    <div className={styles.rhythm}>
      <div className={styles.ring}>
        <svg
          viewBox="0 0 120 120"
          role="img"
          aria-label={`You reflected on ${recorded} of ${days.length} days`}
        >
          <circle cx="60" cy="60" r="48" fill="none" stroke="var(--line)" strokeWidth="8" />
          <circle
            className={styles.progress}
            cx="60"
            cy="60"
            r="48"
            fill="none"
            stroke="var(--accent-strong)"
            strokeWidth="8"
            pathLength="100"
            strokeDasharray={`${days.length ? (recorded / days.length) * 100 : 0} 100`}
            strokeLinecap={recorded ? "round" : "butt"}
            transform="rotate(-90 60 60)"
          />
        </svg>
        <strong aria-hidden="true">
          {recorded}
          <small> / {days.length}</small>
        </strong>
      </div>
      <div>
        <strong>Your weekly rhythm</strong>
        <p>Days you made space for yourself</p>
      </div>
    </div>
  );
}

import { Activity, Headphones, Moon, Sparkles, Sun } from "lucide-react";
import type { MusicCriteria, MusicIntent } from "./schemas";
import { musicIntentLabels } from "./api-types";
import styles from "./MusicPage.module.css";

export const intentVisuals = {
  match: { Icon: Headphones, caption: "Meet yourself where you are" },
  uplift: { Icon: Sun, caption: "A brighter listening direction" },
  calm: { Icon: Moon, caption: "Softer sounds, a slower pace" },
  focus: { Icon: Activity, caption: "Steady, with fewer distractions" },
} satisfies Record<MusicIntent, { Icon: typeof Headphones; caption: string }>;

export function MusicDirection({ criteria }: { criteria: MusicCriteria }) {
  const { Icon, caption } = intentVisuals[criteria.intent];
  return (
    <div className={styles.direction}>
      <div className={styles.directionHeading}>
        <span className={styles.directionIcon}>
          <Icon size={28} aria-hidden="true" />
        </span>
        <div>
          <span className={styles.eyebrow}>YOUR LISTENING COMPASS</span>
          <h3>{musicIntentLabels[criteria.intent]}</h3>
          <p>{caption}</p>
        </div>
      </div>
      <div className={styles.directionMetrics}>
        <div>
          <Activity size={18} aria-hidden="true" />
          <strong>
            {criteria.tempoBpm.min}–{criteria.tempoBpm.max}
            <small> BPM</small>
          </strong>
          <span>Tempo preference</span>
        </div>
        <div>
          <Sun size={18} aria-hidden="true" />
          <strong>
            {Math.round(criteria.intensity.target * 100)}
            <small> /100</small>
          </strong>
          <span>Energy target</span>
        </div>
        <div>
          <Sparkles size={18} aria-hidden="true" />
          <strong>{criteria.vocals === "prefer_instrumental" ? "Instrumental" : "Open"}</strong>
          <span>
            {criteria.vocals === "prefer_instrumental" ? "Preferred sound" : "Vocals welcome"}
          </span>
        </div>
      </div>
      <p className={styles.note}>
        Your preferences guide selection. Track attributes below are provider estimates, not
        guarantees of how you’ll feel.
      </p>
    </div>
  );
}

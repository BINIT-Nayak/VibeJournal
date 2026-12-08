import type { MusicTrack } from "./api-types";
import type { MusicCriteria } from "./schemas";
import { Activity, Globe, Music2 } from "lucide-react";
import { languageCodes } from "./track-metadata";
import styles from "./MusicPage.module.css";

export function TrackEvidence({
  track,
  criteria,
}: {
  track: MusicTrack;
  criteria?: MusicCriteria;
}) {
  const audio = track.metadata?.audio;
  const language = track.metadata?.language;
  const names = language?.languages.map(
    (code) => Object.keys(languageCodes).find((key) => languageCodes[key] === code) ?? code
  );
  return (
    <div className={styles.evidence}>
      <div className={styles.soundProfile}>
        <div className={styles.energyDial}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="40" fill="none" stroke="var(--line)" strokeWidth="7" />
            {audio && (
              <circle
                className={styles.dialFill}
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="var(--accent-strong)"
                strokeWidth="7"
                pathLength="100"
                strokeDasharray={`${audio.energy * 100} 100`}
                transform="rotate(-90 50 50)"
              />
            )}
          </svg>
          <span aria-hidden="true">
            <strong>{audio ? Math.round(audio.energy * 100) : "—"}</strong>
            <small>energy</small>
          </span>
        </div>
        <div className={styles.soundNumbers}>
          <strong>
            <Activity size={17} aria-hidden="true" />
            {audio ? `${Math.round(audio.tempoBpm)} BPM · provider estimate` : "Tempo unknown"}
          </strong>
          <span>
            {audio
              ? `Energy ${Math.round(audio.energy * 100)}/100 · provider estimate`
              : "Energy unknown"}
          </span>
          {audio && criteria && (
            <small>
              Requested tempo: {criteria.tempoBpm.min}–{criteria.tempoBpm.max} BPM · energy target{" "}
              {Math.round(criteria.intensity.target * 100)}/100
            </small>
          )}
        </div>
      </div>
      {audio && (
        <div className={styles.soundMeters}>
          {(
            [
              ["Positivity", audio.positivity, "Reflective", "Bright"],
              ["Instrumentalness", audio.instrumentalness, "More vocal", "More instrumental"],
            ] as const
          ).map(([label, value, low, high]) => (
            <div key={label}>
              <div className={styles.meterHeading}>
                <span>{label} estimate</span>
                <strong>{Math.round(value * 100)}/100</strong>
              </div>
              <div
                className={styles.soundTrack}
                role="meter"
                aria-label={`${label} estimate`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(value * 100)}
              >
                <span style={{ width: `${value * 100}%` }} />
              </div>
              <div className={styles.meterEnds}>
                <span>{low}</span>
                <span>{high}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className={styles.badges}>
        <span>
          {language?.instrumental ? (
            <Music2 size={16} aria-hidden="true" />
          ) : (
            <Globe size={16} aria-hidden="true" />
          )}
          {language
            ? language.instrumental
              ? "Instrumental · source label"
              : `${names?.join(", ")} · source label`
            : "Language unknown"}
        </span>
      </div>
      {(audio || language) && (
        <details>
          <summary>About these attributes</summary>
          <p>
            Matched by title, artist and duration. Metadata can be incomplete or incorrect; these
            are not guarantees of emotional fit.
          </p>
          {audio && (
            <p>
              Tempo, energy and positivity estimates from{" "}
              <a href="https://reccobeats.com" target="_blank" rel="noreferrer">
                ReccoBeats
              </a>
              . Its base catalog metadata originates from Spotify. Numeric attributes guide ranking;
              no audio is uploaded.
            </p>
          )}
          {language && (
            <p>
              Language from the linked work for this{" "}
              <a
                href={`https://musicbrainz.org/recording/${language.recordingId}`}
                target="_blank"
                rel="noreferrer"
              >
                MusicBrainz recording
              </a>
              , not analysis of the sung lyrics.
            </p>
          )}
        </details>
      )}
    </div>
  );
}

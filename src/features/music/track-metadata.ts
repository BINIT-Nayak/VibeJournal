import type { MusicCriteria } from "./schemas";
import type { MusicTrack } from "./api-types";

/** Provider-reported attributes, not independent verification or a prediction of the listener's feelings. */
export type TrackMetadata = {
  audio: {
    source: "ReccoBeats";
    recordingId: string;
    tempoBpm: number;
    energy: number;
    positivity: number;
    instrumentalness: number;
  } | null;
  language: {
    source: "MusicBrainz";
    recordingId: string;
    languages: string[];
    instrumental: boolean;
  } | null;
};

export const languageCodes: Record<string, string> = {
  english: "eng",
  hindi: "hin",
  tamil: "tam",
  telugu: "tel",
  spanish: "spa",
  french: "fra",
  japanese: "jpn",
  korean: "kor",
  portuguese: "por",
  punjabi: "pan",
};
export function languageMatch(metadata: TrackMetadata, preferred: string[]) {
  if (!preferred.length) return "unrestricted";
  if (!metadata.language) return "unknown";
  if (metadata.language.instrumental) return "instrumental";
  return metadata.language.languages.some((code) =>
    preferred.some((name) => languageCodes[name] === code)
  )
    ? "match"
    : "mismatch";
}

export function audioDistance(metadata: TrackMetadata, criteria: MusicCriteria) {
  const audio = metadata.audio;
  if (!audio) return null;
  // A ranking distance, not a probability, clinical measure, or confidence percentage.
  return (
    Math.abs(audio.tempoBpm - criteria.tempoBpm.target) / 160 +
    Math.abs(audio.energy - criteria.intensity.target) +
    Math.abs(audio.positivity - criteria.positivity.target) +
    (criteria.vocals === "prefer_instrumental" ? 1 - audio.instrumentalness : 0)
  );
}

export function rankEnrichedTracks(tracks: MusicTrack[], criteria: MusicCriteria): MusicTrack[] {
  return tracks
    .filter(
      (track) =>
        !track.metadata ||
        languageMatch(track.metadata, criteria.constraints.preferredLanguages) !== "mismatch"
    )
    .map((track, index) => ({ track, index }))
    .sort((a, b) => {
      const priority = (track: MusicTrack) => {
        const match =
          track.metadata && languageMatch(track.metadata, criteria.constraints.preferredLanguages);
        return match === "match" || match === "instrumental" ? 1 : 0;
      };
      const language = priority(b.track) - priority(a.track);
      if (language) return language;
      const aDistance = a.track.metadata ? audioDistance(a.track.metadata, criteria) : null;
      const bDistance = b.track.metadata ? audioDistance(b.track.metadata, criteria) : null;
      if (aDistance !== null && bDistance !== null)
        return aDistance - bDistance || a.index - b.index;
      if (aDistance !== null) return -1;
      if (bDistance !== null) return 1;
      return a.index - b.index;
    })
    .map(({ track }) => track);
}

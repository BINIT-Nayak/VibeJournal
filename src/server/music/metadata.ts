import "server-only";
import { z } from "zod";
import { setTimeout as delay } from "node:timers/promises";
import type { MusicTrack } from "../../features/music/api-types";
import type { TrackMetadata } from "../../features/music/track-metadata";

type ReadJSON = (url: URL, signal: AbortSignal) => Promise<unknown>;
const uuid = z.uuid();
const normalize = (value: string) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const sameRecording = (track: MusicTrack, title: string, artists: string[], duration: number) =>
  !!track.durationMs &&
  normalize(track.title) === normalize(title) &&
  normalize(track.artist) === normalize(artists.join(" & ")) &&
  Math.abs(track.durationMs - duration) <= 1500;
const audioSchema = z.object({
  id: uuid,
  tempo: z.number().finite().positive().max(400),
  energy: z.number().min(0).max(1),
  valence: z.number().min(0).max(1),
  instrumentalness: z.number().min(0).max(1),
});
const recordingSchema = z.object({
  id: uuid,
  title: z.string().max(500),
  length: z.number().positive(),
  "artist-credit": z
    .array(z.object({ name: z.string().max(500) }))
    .min(1)
    .max(20),
});

export async function readAudioMetadata(
  track: MusicTrack,
  read: ReadJSON,
  signal: AbortSignal
): Promise<TrackMetadata["audio"]> {
  if (!track.durationMs) return null;
  const search = new URL("https://api.reccobeats.com/v1/track/search");
  search.search = new URLSearchParams({
    searchText: track.title,
    size: "20",
    page: "0",
  }).toString();
  const payload = z
    .object({ content: z.array(z.unknown()).max(100) })
    .parse(await read(search, signal));
  const candidateSchema = z.object({
    id: uuid,
    trackTitle: z.string().max(500),
    durationMs: z.number().positive(),
    artists: z
      .array(z.object({ name: z.string().max(500) }))
      .min(1)
      .max(20),
    isrc: z
      .string()
      .regex(/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/)
      .nullable()
      .optional(),
  });
  const candidates = payload.content.flatMap((value) => {
    const parsed = candidateSchema.safeParse(value);
    return parsed.success &&
      sameRecording(
        track,
        parsed.data.trackTitle,
        parsed.data.artists.map((a) => a.name),
        parsed.data.durationMs
      )
      ? [parsed.data]
      : [];
  });
  // Duplicate catalog editions with the same ISRC describe one recording. Other ambiguity stays unknown.
  if (!candidates.length || new Set(candidates.map((c) => c.isrc || c.id)).size !== 1) return null;
  const candidate = candidates[0];
  const audio = audioSchema.parse(
    await read(
      new URL(`https://api.reccobeats.com/v1/track/${candidate.id}/audio-features`),
      signal
    )
  );
  if (audio.id !== candidate.id) return null;
  return {
    source: "ReccoBeats",
    recordingId: candidate.id,
    tempoBpm: audio.tempo,
    energy: audio.energy,
    positivity: audio.valence,
    instrumentalness: audio.instrumentalness,
  };
}

export async function readLanguageMetadata(
  track: MusicTrack,
  read: ReadJSON,
  signal: AbortSignal
): Promise<TrackMetadata["language"]> {
  if (!track.durationMs) return null;
  const search = new URL("https://musicbrainz.org/ws/2/recording/");
  // Strip Lucene operators from the search phrase; matching below retains all version words.
  const phrase = (value: string) => normalize(value).replace(/\s+/g, " ");
  search.search = new URLSearchParams({
    query: `recording:"${phrase(track.title)}" AND artist:"${phrase(track.artist)}"`,
    fmt: "json",
    limit: "10",
  }).toString();
  const results = z
    .object({ recordings: z.array(z.unknown()).max(100) })
    .parse(await read(search, signal));
  const candidates = results.recordings.flatMap((value) => {
    const parsed = recordingSchema.safeParse(value);
    return parsed.success &&
      sameRecording(
        track,
        parsed.data.title,
        parsed.data["artist-credit"].map((a) => a.name),
        parsed.data.length
      )
      ? [parsed.data]
      : [];
  });
  if (new Set(candidates.map((c) => c.id)).size !== 1) return null;
  const recording = candidates[0];
  const detail = new URL(`https://musicbrainz.org/ws/2/recording/${recording.id}`);
  detail.search = new URLSearchParams({ inc: "work-rels", fmt: "json" }).toString();
  const parsed = z
    .object({
      id: uuid,
      relations: z
        .array(
          z.object({
            type: z.string(),
            "target-type": z.string(),
            attributes: z.array(z.string()).optional(),
            work: z
              .object({
                languages: z.array(z.string()).optional(),
                language: z.string().nullable().optional(),
              })
              .optional(),
          })
        )
        .max(100),
    })
    .parse(await read(detail, signal));
  if (parsed.id !== recording.id) return null;
  const performances = parsed.relations.filter(
    (r) => r.type === "performance" && r["target-type"] === "work" && r.work
  );
  // Medleys, translated versions, missing works and ambiguous relationships are not guessed.
  if (performances.length !== 1) return null;
  const performance = performances[0];
  if (performance.attributes?.includes("instrumental"))
    return { source: "MusicBrainz", recordingId: recording.id, languages: [], instrumental: true };
  const work = performance.work!;
  const languages = work.languages ?? (work.language ? [work.language] : []);
  if (
    !languages.length ||
    languages.some((language) => !/^[a-z]{3}$/.test(language) || ["und", "mul"].includes(language))
  )
    return null;
  // "zxx" means no linguistic content, which can include wordless vocals.
  // Only the explicit performance attribute above establishes an instrumental label.
  if (languages.includes("zxx")) return null;
  return {
    source: "MusicBrainz",
    recordingId: recording.id,
    languages: [...new Set(languages)],
    instrumental: false,
  };
}

/** Shared per-process budgets and bounded cache; only public recording metadata is retained. */
export function createMetadataLookup(fetcher: typeof fetch = fetch, contactUrl?: string) {
  const cache = new Map<string, { value: TrackMetadata; expires: number }>();
  const nextRequest = new Map<string, number>();
  const cooldown = new Map<string, number>();
  let contact: string | undefined;
  try {
    const url = new URL(contactUrl ?? "");
    if (url.protocol === "https:" && !url.username && !url.password && !/[\r\n]/.test(contactUrl!))
      contact = url.origin;
  } catch {
    /* MusicBrainz requires an identifying application URL. */
  }
  const read: ReadJSON = async (url, signal) => {
    const host = url.hostname;
    if ((cooldown.get(host) ?? 0) > Date.now()) throw new Error("Metadata temporarily unavailable");
    const scheduled = Math.max(Date.now(), nextRequest.get(host) ?? 0);
    if (scheduled - Date.now() > 15000) throw new Error("Metadata queue full");
    nextRequest.set(host, scheduled + (host === "musicbrainz.org" ? 1100 : 250));
    await delay(Math.max(0, scheduled - Date.now()), undefined, { signal });
    signal.throwIfAborted();
    if ((cooldown.get(host) ?? 0) > Date.now()) throw new Error("Metadata temporarily unavailable");
    const response = await fetcher(url, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(3500)]),
      headers: {
        Accept: "application/json",
        ...(host === "musicbrainz.org" ? { "User-Agent": `VibeJournal/0.1 (${contact})` } : {}),
      },
    });
    if (response.status === 429 || response.status === 503) {
      const retry = response.headers.get("retry-after");
      const milliseconds =
        retry && /^\d+$/.test(retry)
          ? Number(retry) * 1000
          : retry
            ? Date.parse(retry) - Date.now()
            : 60000;
      cooldown.set(
        host,
        Date.now() +
          Math.max(60000, Math.min(Number.isFinite(milliseconds) ? milliseconds : 60000, 3600000))
      );
    }
    if (!response.ok) throw new Error("Metadata unavailable");
    return response.json();
  };
  return async (track: MusicTrack, signal: AbortSignal): Promise<TrackMetadata> => {
    const key = JSON.stringify([track.id, track.title, track.artist, track.durationMs]);
    const saved = cache.get(key);
    if (saved && saved.expires > Date.now()) return saved.value;
    const [audio, language] = await Promise.all([
      readAudioMetadata(track, read, signal).catch(() => null),
      contact ? readLanguageMetadata(track, read, signal).catch(() => null) : Promise.resolve(null),
    ]);
    const value = { audio, language };
    if (!signal.aborted) {
      if (cache.size >= 500) cache.delete(cache.keys().next().value!);
      cache.set(key, { value, expires: Date.now() + (audio && language ? 86400000 : 600000) });
    }
    return value;
  };
}

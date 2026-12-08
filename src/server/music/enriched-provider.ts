import "server-only";
import { createItunesProvider } from "./itunes";
import { createMetadataLookup } from "./metadata";
import { rankEnrichedTracks, type TrackMetadata } from "../../features/music/track-metadata";
import type { MusicTrack } from "../../features/music/api-types";
import type { MusicProvider } from "./provider";

type MetadataLookup = (track: MusicTrack, signal: AbortSignal) => Promise<TrackMetadata>;
let sharedLookup: MetadataLookup | undefined;
const defaultLookup: MetadataLookup = (track, signal) => {
  sharedLookup ??= createMetadataLookup(fetch, process.env.AUTH_URL);
  return sharedLookup(track, signal);
};
export function createEnrichedProvider(
  catalog: MusicProvider = createItunesProvider(),
  lookup: MetadataLookup = defaultLookup
): MusicProvider {
  return {
    async recommend(criteria, signal) {
      const tracks = await catalog.recommend(criteria, signal);
      if (process.env.MUSIC_METADATA_ENABLED === "0") return tracks;
      const budget = AbortSignal.timeout(15000);
      const metadataSignal = signal ? AbortSignal.any([signal, budget]) : budget;
      const enriched = await Promise.all(
        tracks.slice(0, 6).map(async (track) => {
          const metadata = await lookup(track, metadataSignal).catch(() => ({
            audio: null,
            language: null,
          }));
          return { ...track, metadata };
        })
      );
      signal?.throwIfAborted();
      return rankEnrichedTracks(enriched, criteria);
    },
  };
}

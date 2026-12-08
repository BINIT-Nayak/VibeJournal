import { describe, expect, it, vi, afterEach } from "vitest";
import {
  readAudioMetadata,
  readLanguageMetadata,
  createMetadataLookup,
} from "@/server/music/metadata";
import { createEnrichedProvider } from "@/server/music/enriched-provider";
import { createItunesProvider } from "@/server/music/itunes";
import { rankEnrichedTracks } from "@/features/music/track-metadata";
import { recommendMusicCriteria } from "@/features/music/recommendation-service";
import type { MusicTrack } from "@/features/music/api-types";
import type { TrackMetadata } from "@/features/music/track-metadata";

const id = "5b5eb477-6149-4a48-870f-f22fbfd800f1";
const otherId = "25b412a1-a991-4664-b18a-ec26b09fcc6c";
const track: MusicTrack = {
  id: "1",
  title: "Yellow",
  artist: "Coldplay",
  durationMs: 266773,
  url: "https://music.apple.com/us/album/example/1",
  reason: "Catalog suggestion",
};
const criteria = recommendMusicCriteria({
  mood: 5,
  energy: 4,
  primaryEmotion: null,
  intent: "calm",
  timeOfDay: "night",
});
const audio: NonNullable<TrackMetadata["audio"]> = {
  source: "ReccoBeats",
  recordingId: id,
  tempoBpm: criteria.tempoBpm.target,
  energy: criteria.intensity.target,
  positivity: criteria.positivity.target,
  instrumentalness: 1,
};
const language: NonNullable<TrackMetadata["language"]> = {
  source: "MusicBrainz",
  recordingId: id,
  languages: ["eng"],
  instrumental: false,
};
const candidate = {
  id,
  trackTitle: track.title,
  artists: [{ name: track.artist }],
  durationMs: track.durationMs,
  isrc: "GBAYE0000267",
};
const features = { id, tempo: 173.372, energy: 0.661, valence: 0.285, instrumentalness: 0.000121 };
const mbCandidate = {
  id,
  title: track.title,
  length: track.durationMs,
  "artist-credit": [{ name: track.artist }],
};
const signal = () => new AbortController().signal;
afterEach(() => vi.unstubAllEnvs());

describe("music metadata matching", () => {
  it("uses a matching recording's validated audio attributes, without sending private context", async () => {
    const read = vi.fn(async (url: URL) =>
      url.pathname.endsWith("search") ? { content: [candidate] } : features
    );
    const result = await readAudioMetadata(track, read, signal());
    expect(result?.tempoBpm).toBe(173.372);
    expect(result?.source).toBe("ReccoBeats");
    expect(read.mock.calls[0][0].searchParams.get("searchText")).toBe("Yellow");
    expect(read.mock.calls.every(([url]) => url.hostname === "api.reccobeats.com")).toBe(true);
  });
  it.each([
    { ...candidate, artists: [{ name: "Cover artist" }] },
    { ...candidate, trackTitle: "Yellow (Live)" },
    { ...candidate, durationMs: 290000 },
  ])("rejects different artists, versions and durations", async (other) => {
    const read = vi.fn(async () => ({ content: [other] }));
    expect(await readAudioMetadata(track, read, signal())).toBeNull();
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("leaves missing duration and ambiguous recording IDs unknown", async () => {
    const read = vi.fn(async () => ({
      content: [candidate, { ...candidate, id: otherId, isrc: "GBAYE0000268" }],
    }));
    expect(await readAudioMetadata({ ...track, durationMs: undefined }, read, signal())).toBeNull();
    expect(read).not.toHaveBeenCalled();
    expect(await readAudioMetadata(track, read, signal())).toBeNull();
  });
  it("permits duplicate editions only when their ISRC agrees", async () => {
    const read = vi.fn(async (url: URL) =>
      url.pathname.endsWith("search")
        ? { content: [candidate, { ...candidate, id: otherId }] }
        : features
    );
    expect((await readAudioMetadata(track, read, signal()))?.recordingId).toBe(id);
  });
  it("rejects invalid feature ranges and mismatched detail IDs", async () => {
    const read = vi.fn(async (url: URL) =>
      url.pathname.endsWith("search") ? { content: [candidate] } : { ...features, energy: 2 }
    );
    await expect(readAudioMetadata(track, read, signal())).rejects.toThrow();
    const wrong = async (url: URL) =>
      url.pathname.endsWith("search") ? { content: [candidate] } : { ...features, id: otherId };
    expect(await readAudioMetadata(track, wrong, signal())).toBeNull();
  });
  it("reads lyric language from the linked work, never from the release country", async () => {
    const read = async (url: URL) =>
      url.searchParams.has("query")
        ? { recordings: [mbCandidate] }
        : {
            id,
            relations: [
              { type: "performance", "target-type": "work", work: { languages: ["hin"] } },
            ],
          };
    expect((await readLanguageMetadata(track, read, signal()))?.languages).toEqual(["hin"]);
  });
  it.each([[], ["und"], ["mul"], ["zxx"], ["zxx", "eng"]].map((languages) => ({ languages })))(
    "keeps unavailable or ambiguous language metadata unknown: %j",
    async ({ languages }) => {
      const read = async (url: URL) =>
        url.searchParams.has("query")
          ? { recordings: [mbCandidate] }
          : {
              id,
              relations: [{ type: "performance", "target-type": "work", work: { languages } }],
            };
      expect(await readLanguageMetadata(track, read, signal())).toBeNull();
    }
  );
  it("recognizes an instrumental performance without assigning the original lyric language", async () => {
    const read = async (url: URL) =>
      url.searchParams.has("query")
        ? { recordings: [mbCandidate] }
        : {
            id,
            relations: [
              {
                type: "performance",
                "target-type": "work",
                attributes: ["instrumental"],
                work: { languages: ["eng"] },
              },
            ],
          };
    expect(await readLanguageMetadata(track, read, signal())).toMatchObject({
      instrumental: true,
      languages: [],
    });
  });
});

describe("ranking and graceful metadata fallback", () => {
  it("ranks closer audio attributes above poor fits and then unknowns", () => {
    const unknown = { ...track, id: "unknown", metadata: { audio: null, language: null } };
    const close = { ...track, id: "close", metadata: { audio, language: null } };
    const far = {
      ...track,
      id: "far",
      metadata: { audio: { ...audio, tempoBpm: 200, energy: 1 }, language: null },
    };
    expect(rankEnrichedTracks([unknown, far, close], criteria).map((t) => t.id)).toEqual([
      "close",
      "far",
      "unknown",
    ]);
  });
  it("excludes known language mismatches, retaining marked unknowns and instrumentals", () => {
    const withLanguage = (id: string, lang: TrackMetadata["language"]) => ({
      ...track,
      id,
      metadata: { audio: null, language: lang },
    });
    const list = [
      withLanguage("unknown", null),
      withLanguage("english", language),
      withLanguage("hindi", { ...language, languages: ["hin"] }),
      withLanguage("instrumental", { ...language, languages: [], instrumental: true }),
    ];
    const constrained = {
      ...criteria,
      constraints: { ...criteria.constraints, preferredLanguages: ["hindi" as const] },
    };
    expect(rankEnrichedTracks(list, constrained).map((t) => t.id)).toEqual([
      "hindi",
      "instrumental",
      "unknown",
    ]);
  });
  it("caches public metadata misses and backs off after service errors", async () => {
    const fetcher = vi.fn(
      async () => new Response(null, { status: 429, headers: { "Retry-After": "120" } })
    );
    const lookup = createMetadataLookup(fetcher as typeof fetch);
    expect(await lookup(track, signal())).toEqual({ audio: null, language: null });
    await lookup(track, signal());
    await lookup({ ...track, id: "different" }, signal());
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("preserves safe catalog results when metadata providers fail", async () => {
    const provider = createEnrichedProvider({ recommend: async () => [track] }, async () => {
      throw new Error("Provider diagnostics");
    });
    expect(await provider.recommend(criteria)).toEqual([
      { ...track, metadata: { audio: null, language: null } },
    ]);
  });
  it("never resurrects tracks excluded by explicit or genre restrictions", async () => {
    const raw = {
      kind: "song",
      trackName: "Yellow",
      artistName: "Coldplay",
      trackTimeMillis: 266773,
      trackViewUrl: track.url,
    };
    const catalog = createItunesProvider((async () =>
      Response.json({
        results: [
          { ...raw, trackId: 1, primaryGenreName: "Pop", trackExplicitness: "notExplicit" },
          { ...raw, trackId: 2, primaryGenreName: "Pop", trackExplicitness: "explicit" },
          { ...raw, trackId: 3, primaryGenreName: "Rock", trackExplicitness: "notExplicit" },
        ],
      })) as typeof fetch);
    const lookup = vi.fn(async () => ({ audio, language }));
    const result = await createEnrichedProvider(catalog, lookup).recommend({
      ...criteria,
      constraints: { ...criteria.constraints, dislikedGenres: ["rock"] },
    });
    expect(result.map((t) => t.id)).toEqual(["1"]);
    expect(lookup).toHaveBeenCalledTimes(1);
  });
  it("can disable extra providers without losing the catalog", async () => {
    vi.stubEnv("MUSIC_METADATA_ENABLED", "0");
    const lookup = vi.fn();
    expect(
      await createEnrichedProvider({ recommend: async () => [track] }, lookup).recommend(criteria)
    ).toEqual([track]);
    expect(lookup).not.toHaveBeenCalled();
  });
});

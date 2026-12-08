import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { TrackEvidence } from "@/features/music/TrackEvidence";
const track = {
  id: "1",
  title: "Song",
  artist: "Artist",
  url: "https://music.apple.com/",
  reason: "Catalog suggestion",
};
describe("music attribute evidence", () => {
  it("labels absent metadata as unknown instead of inventing a fit", () => {
    render(<TrackEvidence track={track} />);
    expect(screen.getByText("Tempo unknown")).toBeVisible();
    expect(screen.getByText("Energy unknown")).toBeVisible();
    expect(screen.getByText("Language unknown")).toBeVisible();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });
  it("distinguishes provider estimates and source language labels", () => {
    render(
      <TrackEvidence
        track={{
          ...track,
          metadata: {
            audio: {
              source: "ReccoBeats",
              recordingId: "5b5eb477-6149-4a48-870f-f22fbfd800f1",
              tempoBpm: 88.3,
              energy: 0.4,
              positivity: 0.5,
              instrumentalness: 0,
            },
            language: {
              source: "MusicBrainz",
              recordingId: "5b5eb477-6149-4a48-870f-f22fbfd800f1",
              languages: ["hin"],
              instrumental: false,
            },
          },
        }}
      />
    );
    expect(screen.getByText("88 BPM · provider estimate")).toBeVisible();
    expect(screen.getByText("Energy 40/100 · provider estimate")).toBeVisible();
    expect(screen.getByText("hindi · source label")).toBeVisible();
    expect(screen.getByText("About these attributes")).toBeVisible();
    expect(screen.getByRole("meter", { name: "Positivity estimate" })).toHaveAttribute(
      "aria-valuenow",
      "50"
    );
    expect(screen.getByRole("meter", { name: "Instrumentalness estimate" })).toHaveAttribute(
      "aria-valuenow",
      "0"
    );
  });
});

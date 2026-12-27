import type { MediaCard, PlaybackSource } from "./media";

export interface DemoTitle extends MediaCard {
  subtitle: string;
  accent: string;
  rowTitle?: string;
  playbackSources?: PlaybackSource[];
  playbackStatus?: "loading" | "ready" | "unavailable";
  playbackError?: string;
}

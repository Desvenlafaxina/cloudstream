import type { MediaCard, MediaEpisode, PlaybackSource } from "./media";

export interface DemoTitle extends MediaCard {
  subtitle: string;
  accent: string;
  rowTitle?: string;
  episodes?: MediaEpisode[];
  selectedEpisodeId?: string;
  playbackSources?: PlaybackSource[];
  playbackStatus?: "loading" | "ready" | "unavailable";
  playbackError?: string;
}

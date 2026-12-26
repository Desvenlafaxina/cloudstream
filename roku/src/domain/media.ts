/** Platform-neutral media models used by the Roku presentation layer. */

export type CloudStreamMediaType =
  | "movie"
  | "series"
  | "anime"
  | "cartoon"
  | "other";

export interface MediaCard {
  id: string;
  title: string;
  providerId?: string;
  posterUrl?: string;
  backdropUrl?: string;
  overview?: string;
  year?: number;
  rating?: string;
  type: CloudStreamMediaType;
}

export interface MediaEpisode {
  id: string;
  title: string;
  season?: number;
  episode?: number;
  thumbnailUrl?: string;
  durationMs?: number;
}

export interface PlaybackSource {
  id: string;
  label: string;
  url: string;
  mimeType?: string;
  subtitles?: SubtitleTrack[];
  /** Optional HTTP headers passed to Roku Video content metadata. */
  headers?: Record<string, string>;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language?: string;
  url: string;
}

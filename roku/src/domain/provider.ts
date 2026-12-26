import type { MediaCard, MediaEpisode, PlaybackSource } from "./media";

/**
 * Roku provider boundary. Android CloudStream extensions (.cs3/DEX) cannot
 * implement this interface; a provider must be explicitly ported to Roku.
 */
export interface CloudStreamProvider {
  readonly id: string;
  readonly name: string;

  search(query: string, signal?: AbortSignal): Promise<MediaCard[]>;
  getHomeRows(signal?: AbortSignal): Promise<MediaRow[]>;
  getEpisodes(mediaId: string, signal?: AbortSignal): Promise<MediaEpisode[]>;
  getPlaybackSources(
    mediaId: string,
    episodeId?: string,
    signal?: AbortSignal,
  ): Promise<PlaybackSource[]>;
}

export interface MediaRow {
  id: string;
  title: string;
  items: MediaCard[];
}

import type { AbortSignal as RokuAbortSignal } from "@roku-sdk/interfaces";
export type { RokuAbortSignal };
import type { MediaCard, MediaEpisode, PlaybackSource } from "./media";

/**
 * Roku provider boundary. Android CloudStream extensions (.cs3/DEX) cannot
 * implement this interface; a provider must be explicitly ported to Roku.
 */
export interface CloudStreamProvider {
  readonly id: string;
  readonly name: string;

  search(query: string, signal?: RokuAbortSignal): Promise<MediaCard[]>;
  getHomeRows(signal?: RokuAbortSignal): Promise<MediaRow[]>;
  getEpisodes(mediaId: string, signal?: RokuAbortSignal): Promise<MediaEpisode[]>;
  getPlaybackSources(
    mediaId: string,
    episodeId?: string,
    signal?: RokuAbortSignal,
  ): Promise<PlaybackSource[]>;
  /** Optional title-based legal-source lookup (for example, public-domain archive matches). */
  findSourcesForTitle?(title: string, year?: number): Promise<PlaybackSource[]>;
  /** Optional provider-specific diagnostics for a completed title-source lookup. */
  getLastLookupErrors?(): string[];
}

export interface MediaRow {
  id: string;
  title: string;
  items: MediaCard[];
}

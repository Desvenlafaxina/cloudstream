import type { CloudStreamProvider, MediaRow, RokuAbortSignal } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

export interface JsonProviderEndpoints {
  home: string;
  search: string;
  episodes: string;
  sources: string;
}

export interface JsonProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  endpoints: JsonProviderEndpoints;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

type JsonRecord = Record<string, unknown>;

function record(value: unknown, label: string): JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid provider response: expected object for ${label}`);
  }
  return value as JsonRecord;
}

function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Invalid provider response: expected array for ${label}`);
  return value;
}

function string(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function media(value: unknown): MediaCard {
  const item = record(value, "media item");
  const type = string(item.type, "other");
  const allowed = ["movie", "series", "anime", "cartoon", "other"] as const;
  return {
    id: string(item.id),
    title: string(item.title),
    posterUrl: optionalString(item.posterUrl),
    backdropUrl: optionalString(item.backdropUrl),
    overview: optionalString(item.overview),
    year: typeof item.year === "number" ? item.year : undefined,
    rating: optionalString(item.rating),
    type: allowed.includes(type as typeof allowed[number]) ? type as MediaCard["type"] : "other",
  };
}

function episode(value: unknown): MediaEpisode {
  const item = record(value, "episode");
  return {
    id: string(item.id),
    title: string(item.title),
    season: typeof item.season === "number" ? item.season : undefined,
    episode: typeof item.episode === "number" ? item.episode : undefined,
    thumbnailUrl: optionalString(item.thumbnailUrl),
    durationMs: typeof item.durationMs === "number" ? item.durationMs : undefined,
  };
}

function source(value: unknown): PlaybackSource {
  const item = record(value, "playback source");
  return {
    id: string(item.id),
    label: string(item.label, "Fuente"),
    url: string(item.url),
    mimeType: optionalString(item.mimeType),
    headers: item.headers && typeof item.headers === "object"
      ? item.headers as Record<string, string>
      : undefined,
    subtitles: Array.isArray(item.subtitles) ? item.subtitles.map(raw => {
      const subtitle = record(raw, "subtitle");
      return {
        id: string(subtitle.id),
        label: string(subtitle.label, "Subtítulos"),
        language: optionalString(subtitle.language),
        url: string(subtitle.url),
      };
    }) : undefined,
  };
}

/**
 * Adapter for an explicitly configured, user-authorized JSON API.
 *
 * Response contract:
 * home -> [{ id, title, items: MediaCard[] }]
 * search -> MediaCard[]
 * episodes -> MediaEpisode[]
 * sources -> PlaybackSource[]
 *
 * This is an integration boundary, not a bundled source catalogue. Android
 * CloudStream extensions are not downloaded or executed by this adapter.
 */
export class HttpJsonProvider implements CloudStreamProvider {
  readonly id: string;
  readonly name: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: JsonProviderConfig) {
    this.id = config.id;
    this.name = config.name;
    if (!/^https?:\/\/[^/]+/i.test(config.baseUrl)) {
      throw new Error("Provider base URL must use HTTP or HTTPS.");
    }
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.timeoutMs = config.timeoutMs ?? 12000;
  }

  private async request(path: string, query?: Record<string, string>, signal?: RokuAbortSignal): Promise<unknown> {
    if (/^https?:\/\//i.test(path) || path.startsWith("//")) throw new Error("Provider endpoint must be a relative path.");
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const queryString = Object.entries(query ?? {}).map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join("&");
    const url = `${this.baseUrl}${cleanPath}${queryString ? `${cleanPath.includes("?") ? "&" : "?"}${queryString}` : ""}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json", ...this.config.headers },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Provider ${this.id} returned HTTP ${response.status}`);
      return await response.json();
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
    }
  }

  async getHomeRows(signal?: RokuAbortSignal): Promise<MediaRow[]> {
    return array(await this.request(this.config.endpoints.home, undefined, signal), "home rows")
      .map(raw => {
        const row = record(raw, "home row");
        return {
          id: string(row.id),
          title: string(row.title),
          items: array(row.items, "row items").map(item => ({ ...media(item), providerId: this.id })),
        };
      });
  }

  async search(query: string, signal?: RokuAbortSignal): Promise<MediaCard[]> {
    return array(await this.request(this.config.endpoints.search, { q: query }, signal), "search results")
      .map(item => ({ ...media(item), providerId: this.id }));
  }

  async getEpisodes(mediaId: string, signal?: RokuAbortSignal): Promise<MediaEpisode[]> {
    return array(await this.request(this.config.endpoints.episodes, { mediaId }, signal), "episodes").map(episode);
  }

  async getPlaybackSources(mediaId: string, episodeId?: string, signal?: RokuAbortSignal): Promise<PlaybackSource[]> {
    const query: Record<string, string> = { mediaId };
    if (episodeId) query.episodeId = episodeId;
    return array(await this.request(this.config.endpoints.sources, query, signal), "playback sources").map(source);
  }
}

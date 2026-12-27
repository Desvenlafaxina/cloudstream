import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

interface DailymotionVideo {
  id?: string; title?: string; description?: string;
  thumbnail_360_url?: string; thumbnail_720_url?: string;
}
interface DailymotionSearchResponse { list?: DailymotionVideo[] }
interface DailymotionPlayerMetadata {
  title?: string;
  error?: { title?: string; type?: string };
  qualities?: Record<string, Array<{ type?: string; url?: string }>>;
}

async function json<T>(url: string, extraHeaders: Record<string, string> = {}): Promise<T> {
  const response = await fetch(url, { headers: { Accept: "application/json", ...extraHeaders } });
  if (!response.ok) throw new Error(`Dailymotion respondió HTTP ${response.status}`);
  return await response.json() as T;
}

/** Dailymotion public-video adapter; uses the public catalog and player metadata endpoints. */
export class DailymotionProvider implements CloudStreamProvider {
  readonly id = "dailymotion";
  readonly name = "Dailymotion";
  private readonly api = "https://api.dailymotion.com";
  private readonly player = "https://www.dailymotion.com/player/metadata/video";

  private async searchVideos(query?: string): Promise<MediaCard[]> {
    const params = `fields=id,title,thumbnail_360_url&limit=24&page=1${query ? `&search=${encodeURIComponent(query)}` : ""}`;
    const result = await json<DailymotionSearchResponse>(`${this.api}/videos?${params}`);
    return (result.list ?? []).filter(video => !!video.id).map(video => ({
      id: video.id!,
      title: video.title || video.id!,
      posterUrl: video.thumbnail_360_url,
      type: "other" as const,
      providerId: this.id,
    }));
  }

  async getHomeRows(): Promise<MediaRow[]> {
    return [{ id: "dailymotion-popular", title: "Dailymotion · Populares", items: await this.searchVideos() }];
  }

  async search(query: string): Promise<MediaCard[]> {
    return this.searchVideos(query);
  }

  async getEpisodes(_mediaId: string): Promise<MediaEpisode[]> {
    return [];
  }

  async getPlaybackSources(mediaId: string): Promise<PlaybackSource[]> {
    const embedUrl = `https://www.dailymotion.com/embed/video/${encodeURIComponent(mediaId)}`;
    const data = await json<DailymotionPlayerMetadata>(`${this.player}/${encodeURIComponent(mediaId)}`, { Referer: embedUrl });
    if (data.error) throw new Error(data.error.title || "Dailymotion no pudo entregar el video.");
    const sources: PlaybackSource[] = [];
    for (const [quality, entries] of Object.entries(data.qualities ?? {})) {
      for (const entry of entries) {
        if (!entry.url) continue;
        const type = entry.type?.toLowerCase();
        if (type === "application/x-mpegurl" || type === "application/vnd.apple.mpegurl") {
          if (quality !== "auto") continue;
          sources.push({
            id: `${mediaId}:hls`,
            label: "HLS automático",
            url: entry.url,
            mimeType: "application/vnd.apple.mpegurl",
            headers: { Referer: embedUrl },
          });
        } else if (type === "video/mp4") {
          sources.push({
            id: `${mediaId}:${quality}`,
            label: quality.replace(/@\d+/, "") + " MP4",
            url: entry.url,
            mimeType: "video/mp4",
            headers: { Referer: embedUrl },
          });
        }
      }
    }
    if (!sources.length) throw new Error("Dailymotion no ofreció una fuente compatible con Roku.");
    return sources;
  }
}

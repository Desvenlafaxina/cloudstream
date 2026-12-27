import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

interface SearchItem {
  videoId?: string;
  title?: string;
  author?: string;
  videoThumbnails?: Array<{ url?: string }>;
}
interface StreamFormat {
  url?: string;
  type?: string;
  container?: string;
  quality?: string;
  resolution?: string;
  encoding?: string;
}
interface VideoInfo {
  videoId?: string;
  title?: string;
  description?: string;
  license?: string;
  author?: string;
  formatStreams?: StreamFormat[];
}

const instances = [
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://invidious.privacyredirect.com",
];

/**
 * Roku-native port of CloudStream's Invidious provider approach.
 * Unlike Android's loadExtractor/NewPipe, Roku resolves API-returned
 * progressive MP4 URLs and only offers videos explicitly marked CC.
 */
export class InvidiousProvider implements CloudStreamProvider {
  readonly id = "invidious-youtube";
  readonly name = "YouTube · Creative Commons (Invidious)";
  private activeInstance = instances[0];

  private async request<T>(path: string): Promise<T> {
    let lastError: unknown;
    for (const instance of instances) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        try {
          const response = await fetch(instance + path, {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error(`Invidious HTTP ${response.status}`);
          const data = await response.json() as T;
          this.activeInstance = instance;
          return data;
        } finally {
          clearTimeout(timer);
        }
      } catch (error) {
        lastError = error;
      }
    }
    throw new Error("Los servidores Invidious no respondieron: " + (lastError instanceof Error ? lastError.message : String(lastError)));
  }

  private toCard(item: SearchItem): MediaCard | undefined {
    if (!item.videoId || !item.title) return undefined;
    return {
      id: item.videoId,
      title: item.title,
      providerId: this.id,
      posterUrl: item.videoThumbnails?.find(image => image.url)?.url ?? `${this.activeInstance}/vi/${item.videoId}/mqdefault.jpg`,
      overview: `Video de YouTube consultado mediante Invidious. La reproducción solo se habilita si la ficha declara Creative Commons.`,
      type: "other",
    };
  }

  async getHomeRows(): Promise<MediaRow[]> {
    const results = await this.request<SearchItem[]>("/api/v1/search?q=creative%20commons%20short%20film&type=video&page=1");
    const items = results.map(item => this.toCard(item)).filter((item): item is MediaCard => !!item);
    return [{ id: "invidious-cc", title: "Videos Creative Commons · YouTube", items: items.slice(0, 20) }];
  }

  async search(query: string): Promise<MediaCard[]> {
    if (!query.trim()) return [];
    const results = await this.request<SearchItem[]>(`/api/v1/search?q=${encodeURIComponent(query + " creative commons")}&type=video&page=1`);
    return results.map(item => this.toCard(item)).filter((item): item is MediaCard => !!item).slice(0, 30);
  }

  async getEpisodes(_mediaId: string): Promise<MediaEpisode[]> { return []; }

  async getPlaybackSources(mediaId: string): Promise<PlaybackSource[]> {
    const info = await this.request<VideoInfo>(`/api/v1/videos/${encodeURIComponent(mediaId)}`);
    const license = (info.license ?? "").toLowerCase();
    if (!license.includes("creative commons") && !license.includes("cc by") && !license.includes("cc0")) {
      throw new Error("Invidious no declara licencia Creative Commons para este video; no se habilita su reproducción.");
    }
    const formats = (info.formatStreams ?? []).filter(format =>
      !!format.url &&
      (format.container ?? "").toLowerCase() === "mp4" &&
      (format.type ?? "").toLowerCase().includes("video/mp4") &&
      /mp4a|aac/i.test(format.type ?? "")
    );
    return formats.slice(0, 5).map((format, index) => ({
      id: `${mediaId}:invidious:${index}`,
      label: `${format.resolution ?? format.quality ?? "MP4"} · Creative Commons`,
      url: format.url!,
      mimeType: "video/mp4",
    }));
  }
}

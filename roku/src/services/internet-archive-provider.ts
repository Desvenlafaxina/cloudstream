import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

type Json = Record<string, unknown>;
interface ArchiveSearchItem { identifier?: string; title?: string; mediatype?: string; date?: string }
interface ArchiveFile {
  name?: string; format?: string; title?: string; original?: string;
  size?: string | number; length?: string | number; height?: number;
}
interface ArchiveMetadata {
  metadata?: { identifier?: string; title?: string; description?: string; mediatype?: string; date?: string; licenseurl?: string; rights?: string };
  files?: ArchiveFile[];
  server?: string;
  dir?: string;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Internet Archive respondió HTTP ${response.status}`);
  return await response.json() as T;
}

function lengthSeconds(value?: string | number): number {
  if (typeof value === "number") return value;
  if (!value) return 0;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric;
  const parts = value.split(":").map(part => Number(part));
  if (parts.some(part => !Number.isFinite(part))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function playable(file: ArchiveFile): boolean {
  const format = (file.format ?? "").toLowerCase();
  const name = (file.name ?? "").toLowerCase();
  // Roku's native Video node needs a stream/container it can decode.
  // Do not advertise MKV/Matroska or arbitrary MOV files as playable.
  const isKnownVideo = /\.(mp4|m4v)$/.test(name) &&
    (format.includes("mpeg4") || format.includes("h.264") || format.includes("mp4") || format === "");
  const duration = lengthSeconds(file.length);
  return isKnownVideo && (duration === 0 || duration >= 10);
}
function mime(file: ArchiveFile): string | undefined {
  const name = (file.name ?? "").toLowerCase();
  if (/\.(mp4|m4v)$/.test(name)) return "video/mp4";
  return undefined;
}

function card(item: ArchiveSearchItem): MediaCard | undefined {
  if (!item.identifier) return undefined;
  return {
    id: item.identifier,
    title: item.title || item.identifier,
    posterUrl: `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`,
    overview: "Contenido del catálogo público de Internet Archive. Revisa los derechos y condiciones del elemento.",
    type: "movie",
    year: item.date && /^\d{4}/.test(item.date) ? Number(item.date.slice(0, 4)) : undefined,
  };
}

/** Native Roku adapter for Internet Archive's public Advanced Search and metadata APIs. */
export class InternetArchiveProvider implements CloudStreamProvider {
  readonly id = "internet-archive";
  readonly name = "Internet Archive";
  private readonly base = "https://archive.org";
  private lookupErrors: string[] = [];

  getLastLookupErrors(): string[] { return [...this.lookupErrors]; }

  private async searchPage(query: string, page: number): Promise<MediaCard[]> {
    const params = [
      `q=${encodeURIComponent(query)}`,
      "fl%5B%5D=identifier", "fl%5B%5D=title", "fl%5B%5D=mediatype", "fl%5B%5D=date",
      "rows=24", `page=${page}`, "output=json",
    ].join("&");
    const result = await getJson<{ response?: { docs?: ArchiveSearchItem[] } }>(`${this.base}/advancedsearch.php?${params}`);
    return (result.response?.docs ?? []).map(card).filter((item): item is MediaCard => !!item)
      .map(item => ({ ...item, providerId: this.id }));
  }

  async getHomeRows(): Promise<MediaRow[]> {
    const items = await this.searchPage("mediatype:movies", 1);
    return [{ id: "archive-featured", title: "Internet Archive · Películas", items }];
  }

  async search(query: string): Promise<MediaCard[]> {
    const safeQuery = query.split('"').join(" ").split("\\").join(" ").trim();
    if (!safeQuery) return [];
    const phrase = '"' + safeQuery + '"';
    return this.searchPage("mediatype:movies AND (title:" + phrase + " OR description:" + phrase + ")", 1);
  }

  private async metadata(identifier: string): Promise<ArchiveMetadata> {
    return getJson<ArchiveMetadata>(`${this.base}/metadata/${encodeURIComponent(identifier)}`);
  }

  // Archive files are alternate encodings/derivatives, not TV episodes.
  // They are exposed as selectable playback sources by getPlaybackSources().
  async getEpisodes(_mediaId: string): Promise<MediaEpisode[]> {
    return [];
  }

  private async getRightsCheckedMetadata(mediaId: string): Promise<ArchiveMetadata> {
    const data = await this.metadata(mediaId);
    const meta = data.metadata ?? {};
    const license = (meta.licenseurl ?? "").toLowerCase();
    const rights = (meta.rights ?? "").toLowerCase();
    const allowedLicense = /creativecommons\.org\/(licenses\/(by(-nc)?(-sa|-nd)?|by-sa|by-nd|zero)\/|publicdomain\/)/.test(license)
      || /public domain|dominio publico|dominio público/.test(rights);
    if (!allowedLicense) {
      throw new Error("El elemento no declara una licencia de dominio público o Creative Commons verificable.");
    }
    return data;
  }

  async findSourcesForTitle(title: string, year?: number): Promise<PlaybackSource[]> {
    const query = title.trim();
    this.lookupErrors = [];
    if (!query) return [];
    let candidates: MediaCard[] = [];
    try { candidates = await this.search(query); }
    catch (error) {
      this.lookupErrors.push(error instanceof Error ? error.message : String(error));
      return [];
    }
    const normalize = (value: string) => value.toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/\([^)]*\)/g, " ")
      .replace(/\b(the|a|an|la|el|los|las|un|una)\b/g, " ")
      .replace(/[^a-z0-9]+/g, " ").trim();
    const target = normalize(query);
    const ranked = candidates.map(item => {
      const candidate = normalize(item.title);
      const a = new Set(target.split(" ").filter(Boolean));
      const b = new Set(candidate.split(" ").filter(Boolean));
      const overlap = a.size ? [...a].filter(token => b.has(token)).length / a.size : 0;
      const exact = candidate === target;
      const yearMatch = !year || !item.year || Math.abs(item.year - year) <= 1;
      return { item, score: exact ? 1 : overlap, yearMatch };
    }).filter(entry => entry.score >= 0.8 && entry.yearMatch)
      .sort((a, b) => Number(b.score === 1) - Number(a.score === 1) || b.score - a.score)
      .slice(0, 5);
    const results: PlaybackSource[] = [];
    for (const candidate of ranked) {
      try {
        const sources = await this.getPlaybackSources(candidate.item.id);
        results.push(...sources.map(source => ({
          ...source,
          id: `archive-title-match:${source.id}`,
          label: `Internet Archive · ${candidate.item.title} · ${source.label}`,
        })));
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        this.lookupErrors.push(candidate.item.title + ": " + detail);
        console.warn("Internet Archive candidate skipped", candidate.item.title, error);
      }
      if (results.length >= 4) break;
    }
    return results.slice(0, 4);
  }

  async getPlaybackSources(mediaId: string, episodeId?: string): Promise<PlaybackSource[]> {
    const data = await this.getRightsCheckedMetadata(mediaId);
    if (!data.server || !data.dir) throw new Error("Internet Archive no devolvió la ubicación de sus archivos.");
    let files = (data.files ?? []).filter(playable);
    if (episodeId) files = files.filter(file => (file.original || file.name) === episodeId);
    if (!episodeId && files.length > 1) {
      const preferred = files.filter(file => !file.original || file.original === file.name);
      if (preferred.length) files = preferred;
    }
    return files.slice(0, 8).map((file, index) => {
      const filename = file.name ?? "";
      const url = `https://${data.server}${data.dir}/${filename.split("/").map(encodeURIComponent).join("/")}`;
      const label = file.height ? `${file.height}p` : file.format || `Fuente ${index + 1}`;
      return {
        id: `${mediaId}:${filename}`,
        label,
        url,
        mimeType: mime(file),
      };
    });
  }
}

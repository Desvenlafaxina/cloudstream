import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

const MAIN = "https://animeav1.com";
const CDN = "https://cdn.animeav1.com";

const CATEGORIES = [
  { id: "recent", title: "Catálogo AnimeAV", path: "/catalogo" },
  { id: "released", title: "Últimos estrenos", path: "?order=latest_released" },
  { id: "added", title: "Recién añadidos", path: "?order=latest_added" },
  { id: "action", title: "Acción", path: "?genre=Acción" },
  { id: "adventure", title: "Aventura", path: "?genre=Aventura" },
  { id: "comedy", title: "Comedia", path: "?genre=Comedia" },
  { id: "sports", title: "Deportes", path: "?genre=Deportes" },
  { id: "drama", title: "Drama", path: "?genre=Drama" },
  { id: "fantasy", title: "Fantasía", path: "?genre=Fantasía" },
  { id: "mystery", title: "Misterio", path: "?genre=Misterio" },
  { id: "romance", title: "Romance", path: "?genre=Romance" },
  { id: "seinen", title: "Seinen", path: "?genre=Seinen" },
  { id: "shoujo", title: "Shoujo", path: "?genre=Shoujo" },
  { id: "shounen", title: "Shounen", path: "?genre=Shounen" },
  { id: "supernatural", title: "Sobrenatural", path: "?genre=Sobrenatural" },
  { id: "suspense", title: "Suspenso", path: "?genre=Suspenso" },
  { id: "horror", title: "Terror", path: "?genre=Terror" },
  { id: "isekai", title: "Isekai", path: "?genre=Isekai" },
];

interface AnimeDetails {
  mediaId?: string;
  title?: string;
  synopsis?: string;
  year?: number;
  rating?: string;
  posterUrl?: string;
  genres?: string[];
}

function absoluteUrl(value?: string): string | undefined {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  if (value.startsWith("/")) return `${MAIN}${value}`;
  return `${MAIN}/${value}`;
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_match, code: string) => String.fromCharCode(parseInt(code, 16)));
}

function cleanText(value: string): string {
  return decodeHtml(value.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function attribute(tag: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`\\b${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return match?.[1] ?? match?.[2] ?? match?.[3];
}

async function requestHtml(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)",
        Referer: `${MAIN}/`,
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`AnimeAV respondió HTTP ${response.status}`);
    return await response.text();
  } catch (error) {
    if (controller.signal.aborted) throw new Error("AnimeAV agotó el límite de 8.5 segundos.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function nearbyValue(html: string, anchorIndex: number, pattern: RegExp): string | undefined {
  const from = Math.max(0, anchorIndex - 1800);
  const to = Math.min(html.length, anchorIndex + 1800);
  const region = html.slice(from, to);
  const matches = [...region.matchAll(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"))];
  if (!matches.length) return undefined;
  const nearest = matches.sort((left, right) =>
    Math.abs(from + (left.index ?? 0) - anchorIndex) - Math.abs(from + (right.index ?? 0) - anchorIndex)
  )[0];
  return nearest[0];
}

function parseCards(html: string): MediaCard[] {
  const results: MediaCard[] = [];
  const seen = new Set<string>();
  const links = /<a\\b[^>]*>[\\s\\S]*?<\\/a>/gi;

  for (const match of html.matchAll(links)) {
    const tag = match[0].slice(0, match[0].indexOf(">") + 1);
    const url = absoluteUrl(attribute(tag, "href"));
    if (!url || !url.includes("/media/") || seen.has(url)) continue;

    const anchorText = cleanText(match[0].slice(match[0].indexOf(">") + 1).replace(/<[/]a>$/i, ""));
    const nearbyHeading = nearbyValue(html, match.index ?? 0, /<h[1-4][^>]*>[^]*?<[/]h[1-4]>/i);
    const headingText = nearbyHeading ? cleanText(nearbyHeading.replace(/^<h[1-4][^>]*>/i, "").replace(/<[/]h[1-4]>$/i, "")) : "";
    const anchorImage = /<img\\b[^>]*>/i.exec(match[0])?.[0] ?? "";\n    const title = (headingText || cleanText(attribute(tag, "title") ?? "") || cleanText(attribute(anchorImage, "alt") ?? "") || anchorText)
      .replace(/^ver +/i, "").replace(/ +/g, " ").trim();
    if (!title) continue;

    const imageTag = anchorImage || nearbyValue(html, match.index ?? 0, /<img[^>]*>/i) ?? "";
    const posterUrl = absoluteUrl(
      attribute(imageTag, "src") ??
      attribute(imageTag, "data-src") ??
      attribute(imageTag, "data-lazy-src") ??
      attribute(imageTag, "data-original"),
    );

    seen.add(url);
    results.push({
      id: "animeav:" + encodeURIComponent(url),
      providerId: "animeav",
      title,
      posterUrl,
      type: "anime",
      language: "es",
    });
  }

  return results;
}

function pageScript(html: string): string | undefined {
  const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
  const script = scripts.find(item => item.includes("sveltekit"));
  if (!script) return undefined;
  return script.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, "");
}

function readDetails(html: string): AnimeDetails {
  const script = pageScript(html) ?? "";
  const read = (pattern: RegExp): string | undefined => pattern.exec(script)?.[1];
  const mediaId = read(/media:\{id:(\d+)/);
  const title = read(/title:"((?:\\.|[^"\\])*)"/);
  const synopsis = read(/synopsis:"((?:\\.|[^"\\])*)"/);
  const startDate = read(/startDate:"(\d{4})/);
  const score = read(/score:([\d.]+)/);
  const genres = [...html.matchAll(/<a\b[^>]*href=["'][^"']*genre[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(match => cleanText(match[1])).filter(Boolean);

  const posterTag = /<img\b[^>]*(?:aspect-poster|covers)[^>]*>/i.exec(html)?.[0]
    ?? /<img\b[^>]*>/i.exec(html)?.[0] ?? "";

  return {
    mediaId,
    title: title ? cleanText(title) : cleanText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? ""),
    synopsis: synopsis ? cleanText(synopsis) : cleanText(/<div\b[^>]*class=["'][^"']*entry text-lead[^"']*["'][^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1] ?? ""),
    year: startDate ? Number(startDate) : undefined,
    rating: score,
    posterUrl: absoluteUrl(attribute(posterTag, "src")) ?? (mediaId ? `${CDN}/covers/${mediaId}.jpg` : undefined),
    genres,
  };
}

function pageUrl(mediaId: string): string | undefined {
  if (!mediaId.startsWith("animeav:")) return undefined;
  try {
    const url = decodeURIComponent(mediaId.slice("animeav:".length));
    return url.startsWith(`${MAIN}/media/`) ? url : undefined;
  } catch {
    return undefined;
  }
}

function parseEpisodes(html: string, url: string): MediaEpisode[] {
  const script = pageScript(html) ?? "";
  const start = script.indexOf("episodes:[");
  if (start < 0) return [];
  const mediaId = /media:\{id:(\d+)/.exec(script)?.[1];
  const slug = url.replace(/\/+$/, "").split("/").pop() ?? "";
  const numbers = new Set<number>();

  for (const match of script.slice(start).matchAll(/\{id:\d+,number:(\d+)\}/g)) {
    const number = Number(match[1]);
    if (Number.isInteger(number) && number > 0) numbers.add(number);
  }

  return [...numbers].sort((a, b) => a - b).map(number => ({
    id: `${MAIN}/media/${slug}/${number}`,
    title: `Episodio ${number}`,
    season: 1,
    episode: number,
    thumbnailUrl: mediaId ? `${CDN}/screenshots/${mediaId}/${number}.jpg` : undefined,
  }));
}

/**
 * Native Roku catalogue adapter based on AnimeAV's published CloudStream
 * provider selectors. It exposes catalogue, search and episode metadata only.
 * No third-party video embed extraction or protected stream handling is done.
 */
export class AnimeAVProvider implements CloudStreamProvider {
  readonly id = "animeav";
  readonly name = "AnimeAV";

  async getHomeRows(): Promise<MediaRow[]> {
    const selected = CATEGORIES.slice(0, 4);
    const rows = await Promise.all(selected.map(async category => {
      const url = `${MAIN}${category.path.startsWith("/") ? category.path : `/catalogo${category.path}`}`;
      const html = await requestHtml(url);
      return {
        id: `animeav-${category.id}`,
        title: category.title,
        items: parseCards(html).slice(0, 20),
      };
    }));
    return rows.filter(row => row.items.length > 0);
  }

  async search(query: string): Promise<MediaCard[]> {
    const term = query.trim();
    if (term.length < 2) return [];
    const html = await requestHtml(`${MAIN}/catalogo?search=${encodeURIComponent(term)}`);
    return parseCards(html).slice(0, 30);
  }

  async getEpisodes(mediaId: string): Promise<MediaEpisode[]> {
    const url = pageUrl(mediaId);
    if (!url) return [];
    const html = await requestHtml(url);
    return parseEpisodes(html, url);
  }

  async getPlaybackSources(_mediaId: string, _episodeId?: string): Promise<PlaybackSource[]> {
    // Playback remains disabled until an authorized, Roku-compatible source exists.
    return [];
  }

  async getDetails(mediaId: string): Promise<AnimeDetails | undefined> {
    const url = pageUrl(mediaId);
    if (!url) return undefined;
    return readDetails(await requestHtml(url));
  }
}

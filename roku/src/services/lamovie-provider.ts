import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { CloudStreamMediaType, MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
import { findPublishedMediaUrls } from "./published-media-urls";
import { resolvePublicMp4Upload } from "./animeav-provider";

const BASE = "https://lamovie.org";
const API = BASE + "/wp-api/v1";
const HEADERS = {
  Accept: "application/json,text/html,application/xhtml+xml,*/*",
  "User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)",
};

type LaMoviePost = {
  _id?: number;
  title?: string;
  slug?: string;
  type?: string;
  overview?: string;
  release_date?: string;
  rating?: string | number;
  images?: { poster?: string; backdrop?: string };
};
type ApiResponse<T> = { error?: boolean; data?: T };
type ListingData = { posts?: LaMoviePost[]; pagination?: { current_page?: number; last_page?: number } };
type SingleData = LaMoviePost;
type EpisodesData = {
  posts?: Array<{ _id?: number; title?: string; season_number?: number; episode_number?: number; still_path?: string; overview?: string }>;
  seasons?: string[];
};
type PlayerData = { embeds?: Array<{ url?: string; server?: string; lang?: string; quality?: string }> };

const SECTIONS = [
  ["movies-latest", "Películas recientes", "movies", "latest"],
  ["movies-popular", "Películas populares", "movies", "popular"],
  ["series-latest", "Series", "tvshows", "latest"],
  ["series-popular", "Series populares", "tvshows", "popular"],
  ["anime-latest", "Anime", "animes", "latest"],
] as const;

function absolute(value?: string): string | undefined {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return "https:" + value;
  return BASE + (value.startsWith("/") ? value : "/" + value);
}
function clean(value: string): string {
  return value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'").replace(/\s+/g, " ").trim();
}
function postTypeFromPath(path: string): string {
  if (path === "series") return "tvshows";
  if (path === "animes") return "animes";
  return "movies";
}
function pathFromType(type?: string): string {
  if (type === "tvshows") return "series";
  if (type === "animes") return "animes";
  if (type === "novels") return "novelas";
  return "peliculas";
}
function toCard(post: LaMoviePost): MediaCard | undefined {
  if (!post.title || !post.slug || !post._id) return undefined;
  const postType = post.type ?? "movies";
  const type: CloudStreamMediaType = postType === "tvshows" ? "series" : postType === "animes" ? "anime" : "movie";
  return {
    id: "lamovie:" + postType + ":" + post.slug + ":" + post._id,
    providerId: "lamovie",
    title: clean(post.title),
    posterUrl: absolute(post.images?.poster),
    backdropUrl: absolute(post.images?.backdrop),
    overview: post.overview ? clean(post.overview) : undefined,
    year: post.release_date ? Number(post.release_date.slice(0, 4)) || undefined : undefined,
    rating: post.rating == null ? undefined : String(post.rating),
    type,
    language: "es",
  };
}
async function request<T>(url: string, referer = BASE + "/"): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, { headers: { ...HEADERS, Referer: referer }, signal: controller.signal });
    if (!response.ok) throw new Error("LaMovie respondió HTTP " + response.status);
    return await response.json() as T;
  } catch (error) {
    if (controller.signal.aborted) throw new Error("LaMovie agotó el límite de 9 segundos.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
async function requestHtml(url: string, referer: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, { headers: { ...HEADERS, Accept: "text/html,application/xhtml+xml,*/*", Referer: referer }, signal: controller.signal });
    if (!response.ok) throw new Error("El servidor de LaMovie respondió HTTP " + response.status);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}
function parseMediaId(id: string): { postType: string; slug: string; postId: string } | undefined {
  const match = /^lamovie:([^:]+):([^:]+):(\d+)$/.exec(id);
  return match ? { postType: match[1], slug: match[2], postId: match[3] } : undefined;
}

export class LaMovieProvider implements CloudStreamProvider {
  readonly id = "lamovie";
  readonly name = "LaMovie";

  async getHomeRows(): Promise<MediaRow[]> {
    const rows = await Promise.all(SECTIONS.map(async ([id, title, postType, orderBy]) => {
      const url = API + "/listing/" + postType + "?page=1&orderBy=" + orderBy + "&order=desc&postType=" + postType + "&postsPerPage=20";
      try {
        const response = await request<ApiResponse<ListingData>>(url);
        const items = (response.data?.posts ?? []).map(toCard).filter((item): item is MediaCard => !!item);
        return { id: "lamovie-" + id, title, items };
      } catch (error) {
        console.warn("LaMovie section failed", id, error);
        return { id: "lamovie-" + id, title, items: [] as MediaCard[] };
      }
    }));
    return rows.filter(row => row.items.length > 0);
  }

  async search(query: string): Promise<MediaCard[]> {
    const term = query.trim();
    if (term.length < 2) return [];
    const url = API + "/search?q=" + encodeURIComponent(term) + "&postType=any&postsPerPage=26";
    const response = await request<ApiResponse<ListingData>>(url);
    return (response.data?.posts ?? []).map(toCard).filter((item): item is MediaCard => !!item);
  }

  async getEpisodes(mediaId: string): Promise<MediaEpisode[]> {
    const parsed = parseMediaId(mediaId);
    if (!parsed || parsed.postType === "movies") return [];
    const singleUrl = API + "/single/" + parsed.postType + "?slug=" + encodeURIComponent(parsed.slug) + "&postType=" + parsed.postType;
    const single = await request<ApiResponse<SingleData>>(singleUrl);
    const postId = String(single.data?._id ?? parsed.postId);
    const firstUrl = API + "/single/episodes/list?_id=" + postId + "&season=1&page=1&postsPerPage=200";
    const first = await request<ApiResponse<EpisodesData>>(firstUrl);
    const seasons = first.data?.seasons?.length ? first.data.seasons : ["1"];
    const episodes = [...(first.data?.posts ?? [])];
    const otherSeasons = await Promise.all(seasons.filter(season => season !== "1").map(async season => {
      const url = API + "/single/episodes/list?_id=" + postId + "&season=" + encodeURIComponent(season) + "&page=1&postsPerPage=200";
      try {
        const response = await request<ApiResponse<EpisodesData>>(url);
        return response.data?.posts ?? [];
      } catch (error) {
        console.warn("LaMovie season lookup failed", season, error);
        return [];
      }
    }));
    for (const seasonEpisodes of otherSeasons) episodes.push(...seasonEpisodes);
    return episodes.map((episode, index) => ({
      id: "lamovie-episode:" + postId + ":" + String(episode._id ?? postId),
      title: clean(episode.title ?? "Episodio " + (index + 1)),
      season: episode.season_number ?? 1,
      episode: episode.episode_number ?? index + 1,
      thumbnailUrl: episode.still_path ? (/^https?:\\/\\//i.test(episode.still_path) ? episode.still_path : "https://image.tmdb.org/t/p/w500" + episode.still_path) : undefined,
    })).sort((a, b) => (a.season ?? 1) - (b.season ?? 1) || (a.episode ?? 0) - (b.episode ?? 0));
  }

  async getPlaybackSources(mediaId: string, episodeId?: string): Promise<PlaybackSource[]> {
    const parsed = parseMediaId(mediaId);
    if (!parsed) return [];
    const episode = episodeId ? /^lamovie-episode:(\d+):(\d+)$/.exec(episodeId) : undefined;
    const postId = episode?.[2] ?? parsed.postId;
    const playerUrl = API + "/player?postId=" + encodeURIComponent(postId) + "&demo=0";
    try {
      const response = await request<ApiResponse<PlayerData>>(playerUrl, BASE + "/");
      const embeds = response.data?.embeds ?? [];
      const sources = new Map<string, PlaybackSource>();
      await Promise.all(embeds.map(async embed => {
        const embedUrl = absolute(embed.url);
        if (!embedUrl || !/^https:\/\//i.test(embedUrl)) return;
        const label = ["LaMovie", embed.lang, embed.server, embed.quality].filter(Boolean).join(" · ");
        if (/\.(?:mp4|m3u8)(?:$|[?#])/i.test(embedUrl)) {
          const hls = /\.m3u8(?:$|[?#])/i.test(embedUrl);
          sources.set(embedUrl, {
            id: "lamovie-" + sources.size,
            label: label + (hls ? " · HLS" : " · MP4"),
            url: embedUrl,
            mimeType: hls ? "application/vnd.apple.mpegurl" : "video/mp4",
            headers: { Referer: BASE + "/", "User-Agent": HEADERS["User-Agent"] },
          });
          return;
        }
        if (/mp4upload\.com\//i.test(embedUrl)) {
          try {
            const direct = await resolvePublicMp4Upload(embedUrl, BASE + "/");
            if (direct && !sources.has(direct)) sources.set(direct, {
              id: "lamovie-mp4upload-" + sources.size,
              label: label + " · MP4",
              url: direct,
              mimeType: "video/mp4",
              headers: { Referer: embedUrl, "User-Agent": HEADERS["User-Agent"] },
            });
          } catch (error) {
            console.warn("LaMovie public MP4 embed resolution failed", error);
          }
          return;
        }
        // Only accept direct MP4/HLS URLs explicitly published in public page markup.
        // Protected players, login walls and DRM flows are deliberately not bypassed.
        try {
          const html = await requestHtml(embedUrl, BASE + "/");
          for (const direct of findPublishedMediaUrls(html, embedUrl)) {
            if (sources.has(direct)) continue;
            const hls = /\.m3u8(?:$|[?#])/i.test(direct);
            sources.set(direct, {
              id: "lamovie-public-" + sources.size,
              label: label + (hls ? " · HLS público" : " · MP4 público"),
              url: direct,
              mimeType: hls ? "application/vnd.apple.mpegurl" : "video/mp4",
              headers: { Referer: embedUrl, "User-Agent": HEADERS["User-Agent"] },
            });
          }
        } catch (error) {
          console.warn("LaMovie public embed lookup failed", error);
        }
      }));
      return [...sources.values()];
    } catch (error) {
      console.warn("LaMovie source lookup failed", error);
      return [];
    }
  }
}

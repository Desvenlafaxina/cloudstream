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

type ImageValue = string | {
  url?: string; path?: string; src?: string; original?: string;
  full?: string; large?: string; medium?: string; file_path?: string;
};
type LaMoviePost = {
  _id?: number;
  title?: string;
  slug?: string;
  type?: string;
  overview?: string;
  release_date?: string;
  rating?: string | number;
  images?: {
    poster?: ImageValue; backdrop?: ImageValue;
    poster_path?: string; backdrop_path?: string;
  };
  poster?: ImageValue;
  backdrop?: ImageValue;
  poster_path?: string;
  backdrop_path?: string;
  poster_url?: string;
  backdrop_url?: string;
  cover?: ImageValue;
  background?: ImageValue;
  thumbnail?: ImageValue;
  image?: ImageValue;
  featured_image?: ImageValue;
};
type ApiResponse<T> = { error?: boolean; data?: T };
type ListingData = { posts?: LaMoviePost[]; pagination?: { current_page?: number; last_page?: number } };
type SingleData = LaMoviePost;
type EpisodesData = {
  posts?: Array<{ _id?: number; title?: string; season_number?: number; episode_number?: number; still_path?: string; overview?: string }>;
  seasons?: string[];
};
type PlayerData = { error?: boolean; embeds?: Array<{ url?: string; server?: string; lang?: string; quality?: string }> };

const SECTIONS = [
  ["movies-latest", "Películas recientes", "movies", "latest"],
  ["movies-popular", "Películas populares", "movies", "popular"],
  ["series-latest", "Series", "tvshows", "latest"],
  ["series-popular", "Series populares", "tvshows", "popular"],
  ["anime-latest", "Anime", "animes", "latest"],
] as const;

function absolute(value?: string): string | undefined {
  if (!value) return undefined;
  if (/^https:\/\//i.test(value)) return value;
  if (/^http:\/\//i.test(value)) return value.replace(/^http:/i, "https:");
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
function imageUrl(value: ImageValue | undefined, size: "w500" | "w1280"): string | undefined {
  const raw = typeof value === "string"
    ? value
    : value?.url ?? value?.src ?? value?.path ?? value?.original ?? value?.full
      ?? value?.large ?? value?.medium ?? value?.file_path;
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.replace(/^http:/i, "https:");
  if (trimmed.startsWith("//")) return "https:" + trimmed;
  // TMDB image paths are relative to image.tmdb.org; WordPress uploads are
  // relative to the site's uploads directory.
  if (/^\/wp-content\/uploads\//i.test(trimmed)) return BASE + trimmed;
  if (trimmed.startsWith("/")) return "https://image.tmdb.org/t/p/" + size + trimmed;
  if (/^(?:\d{4}\/|wp-content\/uploads\/)/i.test(trimmed))
    return BASE + "/wp-content/uploads/" + trimmed.replace(/^wp-content\/uploads\//i, "");
  return undefined;
}
function toCard(post: LaMoviePost): MediaCard | undefined {
  if (!post.title || !post.slug || !post._id) return undefined;
  const postType = post.type ?? "movies";
  const type: CloudStreamMediaType = postType === "tvshows" ? "series" : postType === "animes" ? "anime" : "movie";
  return {
    id: "lamovie:" + postType + ":" + post.slug + ":" + post._id,
    providerId: "lamovie",
    title: clean(post.title),
    posterUrl: imageUrl(post.images?.poster ?? post.images?.poster_path ?? post.poster ?? post.poster_path ?? post.poster_url ?? post.cover ?? post.thumbnail ?? post.image ?? post.featured_image, "w500"),
    backdropUrl: imageUrl(post.images?.backdrop ?? post.images?.backdrop_path ?? post.backdrop ?? post.backdrop_path ?? post.backdrop_url ?? post.background, "w1280"),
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


const PLAYER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
function absoluteFrom(value: string, base: string): string | undefined {
  const raw = value.trim();
  if (/^https:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return "https:" + raw;
  const origin = /^(https:\/\/[^/]+)/i.exec(base)?.[1];
  if (!origin) return undefined;
  if (raw.startsWith("/")) return origin + raw;
  return origin + "/" + raw;
}
function originFrom(url: string): string {
  return /^(https:\/\/[^/]+)/i.exec(url)?.[1] ?? BASE;
}
function hostFrom(url: string): string {
  return (/^https:\/\/([^/:?#]+)/i.exec(url)?.[1] ?? "").toLowerCase().replace(/^www\./, "");
}
function isDirectMedia(url: string): boolean {
  return /^https:\/\//i.test(url) && /\.(?:mp4|m3u8)(?:$|[?#])/i.test(url);
}
function unpackPacker(script: string): string {
  const match = /}\s*\(\s*'([\s\S]*?)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*'([\s\S]*?)'\.split\('\|'\)/.exec(script);
  if (!match) return script;
  const payload = match[1].replace(/\\'/g, "'");
  const radix = Number(match[2]), count = Number(match[3]), symbols = match[4].split("|");
  if (!Number.isInteger(radix) || radix < 2 || radix > 62 || symbols.length !== count) return script;
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const decode = (word: string): number => {
    let value = 0;
    for (const char of word) {
      const digit = alphabet.indexOf(char);
      if (digit < 0 || digit >= radix) return -1;
      value = value * radix + digit;
    }
    return value;
  };
  return payload.replace(/\b[0-9a-zA-Z]+\b/g, word => {
    const index = decode(word);
    return index >= 0 && index < symbols.length && symbols[index] ? symbols[index] : word;
  });
}
function readJsonObjectAfter(html: string, marker: RegExp): Record<string, unknown> | undefined {
  const match = marker.exec(html);
  if (!match) return undefined;
  const start = html.indexOf("{", match.index + match[0].length - 1);
  if (start < 0) return undefined;
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) {
      try { return JSON.parse(html.slice(start, i + 1)) as Record<string, unknown>; } catch { return undefined; }
    }
  }
  return undefined;
}
function voeBase64(input: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const value = input.replace(/[^A-Za-z0-9+/=]/g, "");
  let output = "";
  for (let i = 0; i < value.length; i += 4) {
    const a = alphabet.indexOf(value[i] ?? ""), b = alphabet.indexOf(value[i + 1] ?? "");
    const cc = value[i + 2] === "=" ? 0 : alphabet.indexOf(value[i + 2] ?? "");
    const d = value[i + 3] === "=" ? 0 : alphabet.indexOf(value[i + 3] ?? "");
    if (a < 0 || b < 0 || cc < 0 || d < 0) throw new Error("VOE devolvió datos públicos inválidos.");
    const bits = (a << 18) | (b << 12) | (cc << 6) | d;
    output += String.fromCharCode((bits >> 16) & 255);
    if (value[i + 2] !== "=" && value[i + 2] !== undefined) output += String.fromCharCode((bits >> 8) & 255);
    if (value[i + 3] !== "=" && value[i + 3] !== undefined) output += String.fromCharCode(bits & 255);
  }
  return output;
}
function decodeVoePublicConfig(encoded: string): Record<string, unknown> {
  const rotated = encoded.replace(/[a-zA-Z]/g, char => {
    const code = char.charCodeAt(0), base = code >= 97 ? 97 : 65;
    return String.fromCharCode(((code - base + 13) % 26) + base);
  });
  const cleaned = rotated.replace(/@\$|\^\^|~@|%\?|\*~|!!|#&/g, "").replace(/_/g, "");
  const first = voeBase64(cleaned);
  const shifted = Array.from(first, char => String.fromCharCode(char.charCodeAt(0) - 3)).join("");
  return JSON.parse(voeBase64(shifted.split("").reverse().join(""))) as Record<string, unknown>;
}
async function resolveVoePublic(embedUrl: string, referer: string): Promise<Array<{url:string;headers:Record<string,string>}>> {
  const html = await requestHtml(embedUrl, referer);
  const redirect = /window\.location\.href\s*=\s*['"]([^'"]+)['"]/i.exec(html)?.[1];
  let pageHtml = html, pageUrl = embedUrl;
  if (redirect && /^https:\/\//i.test(redirect)) {
    pageUrl = redirect;
    pageHtml = await requestHtml(redirect, embedUrl);
  }
  const json = /<script\b[^>]*type\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i.exec(pageHtml)?.[1]?.trim();
  if (!json) return [];
  let encoded: string | undefined;
  try {
    const parsed: unknown = JSON.parse(json);
    if (Array.isArray(parsed) && typeof parsed[0] === "string") encoded = parsed[0];
    else if (typeof parsed === "string") encoded = parsed;
  } catch { encoded = /^\[\s*"([^"]+)"\s*\]$/.exec(json)?.[1]; }
  if (!encoded) return [];
  const config = decodeVoePublicConfig(encoded);
  const out: Array<{url:string;headers:Record<string,string>}> = [];
  const headers = { "User-Agent": PLAYER_UA, Referer: pageUrl };
  const fallback = Array.isArray(config.fallback) ? config.fallback : [];
  for (const item of fallback) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;
    if (String(entry.type ?? "").toLowerCase() !== "mp4" || typeof entry.file !== "string") continue;
    if (isDirectMedia(entry.file)) out.push({ url: entry.file, headers });
  }
  if (!out.length && typeof config.direct_access_url === "string" && isDirectMedia(config.direct_access_url))
    out.push({ url: config.direct_access_url, headers });
  if (typeof config.source === "string" && isDirectMedia(config.source))
    out.push({ url: config.source, headers: { ...headers, Accept: "application/vnd.apple.mpegurl,*/*" } });
  return out;
}
async function resolveHlsWish(embedUrl: string, referer: string): Promise<Array<{url:string;headers:Record<string,string>}>> {
  const html = await requestHtml(embedUrl, referer);
  let candidate = /\bfile\s*:\s*["']([^"']+)["']/i.exec(html)?.[1]?.replace(/\\\//g, "/");
  if (!candidate) {
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
    const unpacked = scripts.map(s => unpackPacker(s.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, ""))).join("\n");
    candidate = /["']([^"']{12,}\.m3u8(?:\?[^"']*)?)["']/i.exec(unpacked)?.[1];
  }
  if (!candidate) candidate = /https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i.exec(html)?.[0];
  const url = candidate ? absoluteFrom(candidate, embedUrl) : undefined;
  if (!url || !isDirectMedia(url)) return [];
  return [{ url, headers: { "User-Agent": PLAYER_UA, Referer: originFrom(embedUrl) + "/" } }];
}
async function resolveVimeoPublic(embedUrl: string, referer: string): Promise<Array<{url:string;headers:Record<string,string>}>> {
  const match = /(?:player\.)?vimeo\.com\/(?:video\/)?(\d+)/i.exec(embedUrl);
  if (!match) return [];
  const id = match[1];
  const query = embedUrl.includes("?") ? "?" + embedUrl.split("?").slice(1).join("?").split("#")[0] : "";
  const configUrl = "https://player.vimeo.com/video/" + id + "/config" + query;
  const jsonText = await requestHtml(configUrl, referer);
  let config: Record<string, unknown>;
  try { config = JSON.parse(jsonText) as Record<string, unknown>; }
  catch { return []; }
  const request = config.request && typeof config.request === "object" ? config.request as Record<string, unknown> : {};
  const files = request.files && typeof request.files === "object" ? request.files as Record<string, unknown> : {};
  const headers: Record<string,string> = { "User-Agent": PLAYER_UA, Referer: "https://player.vimeo.com/" };
  const hls = files.hls && typeof files.hls === "object" ? files.hls as Record<string, unknown> : undefined;
  if (hls) {
    const cdns = hls.cdns && typeof hls.cdns === "object" ? hls.cdns as Record<string, unknown> : {};
    const preferred = typeof hls.default_cdn === "string" ? hls.default_cdn : "";
    const selected = (preferred && cdns[preferred] && typeof cdns[preferred] === "object"
      ? cdns[preferred] : Object.values(cdns).find(value => value && typeof value === "object")) as Record<string, unknown> | undefined;
    const hlsUrl = typeof selected?.url === "string" ? selected.url : undefined;
    if (hlsUrl && isDirectMedia(hlsUrl) && !/\/playlist\/drm\//i.test(hlsUrl)) return [{ url: hlsUrl, headers }];
  }
  const progressive = Array.isArray(files.progressive) ? files.progressive as Array<Record<string, unknown>> : [];
  const candidates = progressive.filter(item => typeof item.url === "string" && isDirectMedia(item.url) && !/\/playlist\/drm\//i.test(item.url as string))
    .sort((a, b) => Number(b.width ?? 0) - Number(a.width ?? 0));
  const mp4 = typeof candidates[0]?.url === "string" ? candidates[0].url : undefined;
  return mp4 ? [{ url: mp4, headers }] : [];
}
async function resolveVimeosPublic(embedUrl: string, referer: string): Promise<Array<{url:string;headers:Record<string,string>}>> {
  let html = await requestHtml(embedUrl, referer);
  const origin = originFrom(embedUrl);
  // Vimeos exposes its public playback grant only after its hidden form is posted.
  const form = /<form\b[^>]*id=["']playback["'][^>]*>([\s\S]*?)<\/form>/i.exec(html);
  if (form) {
    const actionRaw = /<form\b[^>]*action=["']([^"']+)["']/i.exec(form[0])?.[1];
    const action = actionRaw ? absoluteFrom(actionRaw, embedUrl) : embedUrl;
    const fields: string[] = [];
    for (const input of form[1].match(/<input\b[^>]*>/gi) ?? []) {
      const name = /\bname=["']([^"']+)["']/i.exec(input)?.[1];
      const value = /\bvalue=["']([^"']*)["']/i.exec(input)?.[1] ?? "";
      if (name) fields.push(encodeURIComponent(name) + "=" + encodeURIComponent(value));
    }
    if (action && fields.length) {
      const response = await fetch(action, {
        method: "POST",
        headers: { ...HEADERS, "User-Agent": PLAYER_UA, Accept: "text/html,application/xhtml+xml,*/*", "Content-Type": "application/x-www-form-urlencoded", Origin: origin, Referer: embedUrl },
        body: fields.join("&"),
      });
      if (!response.ok) throw new Error("Vimeos playback form HTTP " + response.status);
      html = await response.text();
    }
  }
  let playback = readJsonObjectAfter(html, /XVSPlaybackGuard\.create\s*\(/)
    ?? readJsonObjectAfter(html, /pgRuntimeGrant\s*=/)
    ?? readJsonObjectAfter(html, /const\s+CONFIG\s*=/)
    ?? readJsonObjectAfter(html, /window\.VIDAPI_CF_STREAM_RESPONSE\s*=/);
  let raw: string | undefined, credential: string | undefined;
  if (playback) {
    const grant = playback.pgRuntimeGrant && typeof playback.pgRuntimeGrant === "object"
      ? playback.pgRuntimeGrant as Record<string, unknown> : playback;
    raw = typeof grant.url === "string" ? grant.url : undefined;
    credential = typeof grant.credential === "string" ? grant.credential : undefined;
    if (!raw && typeof playback.file === "string") raw = playback.file;
    if (!raw && playback.data && typeof playback.data === "object") {
      const streams = (playback.data as Record<string, unknown>).stream_urls;
      if (Array.isArray(streams) && typeof streams[0] === "string") raw = streams[0];
    }
  }
  if (!raw) {
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
    const unpacked = scripts.map(s => unpackPacker(s.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, ""))).join("\n");
    raw = /https?:\/\/[^\s'"<>\\]+\.m3u8[^\s'"<>\\]*/i.exec(unpacked)?.[0]
      ?? /https?:\/\/[^\s'"<>\\]+\.m3u8[^\s'"<>\\]*/i.exec(html)?.[0];
  }
  if (!raw) return [];
  const url = absoluteFrom(raw.replace(/\\\//g, "/").replace(/&amp;/g, "&"), embedUrl);
  if (!url || !isDirectMedia(url)) return [];
  const headers: Record<string,string> = { "User-Agent": PLAYER_UA, Referer: origin + "/" };
  if (credential) headers["X-XVS-Playback"] = credential;
  return [{ url, headers }];
}
// Only resolve direct MP4/HLS URLs publicly exposed by the host page. Protected players, login walls and DRM flows are deliberately not bypassed.
async function resolveLaMovieEmbed(embedUrl: string, referer: string, depth = 0): Promise<Array<{url:string;headers:Record<string,string>}>> {
  if (depth > 2 || !/^https:\/\//i.test(embedUrl)) return [];
  // Some LaMovie server records expose the signed HLS playlist itself instead of
  // a Vimeos player page. Preserve its query string: it carries temporary access.
  if (isDirectMedia(embedUrl)) {
    return [{ url: embedUrl, headers: { "User-Agent": PLAYER_UA, Referer: referer } }];
  }
  const host = hostFrom(embedUrl);
  if (host === "vimeo.com" || host === "player.vimeo.com") return resolveVimeoPublic(embedUrl, referer);
  if (/^(?:vimeos\.net|vimeos\.zip)$/.test(host)) return resolveVimeosPublic(embedUrl, referer);
  if (/^(?:hlswish\.com|streamwish\.com|streamwish\.to|strwish\.com|wishfast\.top|hanerix\.com|vibuxer\.com)$/.test(host))
    return resolveHlsWish(embedUrl, referer);
  if (host === "voe.sx") return resolveVoePublic(embedUrl, referer);
  if (host === "goodstream.one") return resolveHlsWish(embedUrl, referer);
  if (host === "mp4upload.com") {
    const direct = await resolvePublicMp4Upload(embedUrl, referer);
    return direct && isDirectMedia(direct) ? [{ url: direct, headers: { "User-Agent": PLAYER_UA, Referer: embedUrl } }] : [];
  }
  const html = await requestHtml(embedUrl, referer);
  const direct = findPublishedMediaUrls(html, embedUrl).filter(isDirectMedia)
    .map(url => ({ url, headers: { "User-Agent": PLAYER_UA, Referer: embedUrl } }));
  if (direct.length) return direct;
  if (host === "videoapp.zip" || host === "videoapi.la" || host === "videoapp.mov") {
    const iframe = /<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i.exec(html)?.[1];
    const next = iframe ? absoluteFrom(iframe.replace(/&amp;/g, "&"), embedUrl) : undefined;
    return next ? resolveLaMovieEmbed(next, embedUrl, depth + 1) : [];
  }
  return [];
}

/** Shared resolver for ordinary public media embeds exposed by provider APIs. */
export async function resolvePublicMediaEmbed(embedUrl: string, referer: string): Promise<Array<{url:string;headers:Record<string,string>}>> {
  return resolveLaMovieEmbed(embedUrl, referer);
}

export class LaMovieProvider implements CloudStreamProvider {
  readonly id = "lamovie";
  readonly name = "LaMovie";
  private lastLookupErrors: string[] = [];
  getLastLookupErrors(): string[] { return [...this.lastLookupErrors]; }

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
    this.lastLookupErrors = [];
    const term = query.trim();
    if (term.length < 2) return [];
    const types = ["movies", "tvshows", "animes"];
    const responses = await Promise.all(types.map(async postType => {
      try {
        const url = API + "/search?q=" + encodeURIComponent(term) + "&postType=" + postType + "&postsPerPage=26";
        const response = await request<ApiResponse<ListingData>>(url);
        return (response.data?.posts ?? []).map(post => ({ ...post, type: post.type ?? postType }));
      } catch (error) {
        this.lastLookupErrors.push("Búsqueda " + postType + ": " + (error instanceof Error ? error.message : String(error)));
        console.warn("LaMovie search failed", postType, error);
        return [];
      }
    }));
    let posts: LaMoviePost[] = responses.flat();
    // The upstream CloudStream extension uses postType=any. Some site builds
    // only honor the split post types above, while others only honor "any".
    if (!posts.length) {
      try {
        const url = API + "/search?q=" + encodeURIComponent(term) + "&postType=any&postsPerPage=26";
        const response = await request<ApiResponse<ListingData>>(url);
        posts = response.data?.posts ?? [];
      } catch (error) {
        this.lastLookupErrors.push("Búsqueda general: " + (error instanceof Error ? error.message : String(error)));
      }
    }
    const unique = new Map<string, MediaCard>();
    for (const post of posts) {
      const card = toCard(post);
      if (card && !unique.has(card.id)) unique.set(card.id, card);
    }
    return [...unique.values()];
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
      thumbnailUrl: episode.still_path ? (/^https?:\/\//i.test(episode.still_path) ? episode.still_path : "https://image.tmdb.org/t/p/w500" + episode.still_path) : undefined,
    })).sort((a, b) => (a.season ?? 1) - (b.season ?? 1) || (a.episode ?? 0) - (b.episode ?? 0));
  }

  async getPlaybackSources(mediaId: string, episodeId?: string): Promise<PlaybackSource[]> {
    this.lastLookupErrors = [];
    const parsed = parseMediaId(mediaId);
    if (!parsed) return [];
    const episode = episodeId ? /^lamovie-episode:(\d+):(\d+)$/.exec(episodeId) : undefined;
    // The player endpoint expects the selected episode post ID, not the parent series ID.
    const postId = episode?.[2] ?? parsed.postId;
    const playerUrl = API + "/player?postId=" + encodeURIComponent(postId) + "&demo=0";
    try {
      const response = await request<ApiResponse<PlayerData>>(playerUrl, BASE + "/");
      const data = response.data;
      if (response.error || data?.error || !Array.isArray(data?.embeds)) { this.lastLookupErrors.push("La API /player no devolvió una lista de embeds válida."); return []; }
      const validEmbeds = data.embeds.filter(embed => {
        const url = embed?.url?.trim();
        if (!url || !/^(?:https?:\/\/|\/\/|\/)/i.test(url)) return false;
        // La API devuelve este embed de prueba cuando postId no existe.
        if (/lamovie\.org\/embed\.html/i.test(url)) return false;
        return true;
      });
      if (!validEmbeds.length) this.lastLookupErrors.push("La API /player devolvió cero servidores para postId=" + postId + ".");
      const resolved = await Promise.all(validEmbeds.map(async (embed, index) => {
        const embedUrl = absolute(embed.url);
        if (!embedUrl) return [] as PlaybackSource[];
        try {
          const found = await resolveLaMovieEmbed(embedUrl, playerUrl);
          if (!found.length) this.lastLookupErrors.push("Servidor " + (embed.server ?? index + 1) + ": embed público no compatible o sin enlace directo (" + embedUrl + ").");
          return found.map((item, sourceIndex): PlaybackSource => {
            const hls = /\.m3u8(?:$|[?#])/i.test(item.url);
            const quality = embed.quality ? " · " + embed.quality : "";
            const language = embed.lang ? " · " + embed.lang : "";
            const server = embed.server ? " · " + embed.server : "";
            return {
              id: "lamovie-" + index + "-" + sourceIndex,
              label: "LaMovie" + language + server + quality + (hls ? " · HLS" : " · MP4"),
              url: item.url,
              mimeType: hls ? "application/vnd.apple.mpegurl" : "video/mp4",
              headers: item.headers,
            };
          });
        } catch (error) {
          this.lastLookupErrors.push("Servidor " + (embed.server ?? index + 1) + ": " + (error instanceof Error ? error.message : String(error)));
          console.warn("LaMovie host resolver failed", embed.server, embedUrl, error);
          return [] as PlaybackSource[];
        }
      }));
      const unique = new Map<string, PlaybackSource>();
      for (const source of resolved.flat()) if (!unique.has(source.url)) unique.set(source.url, source);
      return [...unique.values()];
    } catch (error) {
      this.lastLookupErrors.push(error instanceof Error ? error.message : String(error));
      console.warn("LaMovie source lookup failed", error);
      return [];
    }
  }
}

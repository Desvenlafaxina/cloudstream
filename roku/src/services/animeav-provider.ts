import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
import { findPublishedMediaUrls } from "./published-media-urls";

const MAIN = "https://animeav1.com";
const CDN = "https://cdn.animeav1.com";

const CATEGORIES = [
  { id: "recent", title: "Episodios recientemente actualizados", path: "/" },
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

  // Parse media anchors independently of a specific card wrapper.
  const anchors = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)];
  for (const match of anchors) {
    const tag = match[0];
    const openingTag = tag.slice(0, tag.indexOf(">") + 1);
    const url = absoluteUrl(attribute(openingTag, "href"));
    if (!url || !/\/media\//i.test(url)) continue;

    // Homepage cards can link to an episode; use the series URL as identity.
    const canonicalUrl = url.replace(/\/+$/, "").replace(/\/\d+$/, "");
    if (seen.has(canonicalUrl)) continue;

    const index = match.index ?? 0;
    const heading = nearbyValue(html, index, /<h[1-4]\b[^>]*>[\s\S]*?<\/h[1-4]>/i);
    const srTitle = nearbyValue(html, index, /<span\b[^>]*class\s*=\s*["'][^"']*sr-only[^"']*["'][^>]*>[\s\S]*?<\/span>/i);
    const image = nearbyValue(html, index, /<img\b[^>]*>/i) ?? "";
    const title = cleanText(
      heading ??
      srTitle ??
      attribute(openingTag, "title") ??
      attribute(image, "alt") ??
      tag.replace(/^<a\b[^>]*>/i, "").replace(/<\/a>$/i, ""),
    );
    if (!title) continue;

    const posterUrl = absoluteUrl(
      attribute(image, "src") ??
      attribute(image, "data-src") ??
      attribute(image, "data-lazy-src") ??
      attribute(image, "data-original"),
    );

    seen.add(canonicalUrl);
    results.push({
      id: "animeav:" + encodeURIComponent(canonicalUrl),
      providerId: "animeav",
      title: title.replace(/^Ver\s+/i, "").replace(/\s+\d+$/, "").trim(),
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
  const mediaId = /media:\{id:(\d+)/.exec(script)?.[1];
  const slug = url.replace(/\/+$/, "").split("/").pop() ?? "";
  const numbers = new Set<number>();

  if (start >= 0) {
    for (const match of script.slice(start).matchAll(/\{id:\d+,number:(\d+)\}/g)) {
      const number = Number(match[1]);
      if (Number.isInteger(number) && number > 0) numbers.add(number);
    }
  }

  // Fallback to canonical episode links in the rendered HTML.
  if (numbers.size === 0) {
    const links = [...html.matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*\/media\/[^"]+)"|'([^']*\/media\/[^']+)'|([^\s>]*\/media\/[^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi)];
    for (const match of links) {
      const href = match[1] ?? match[2] ?? match[3] ?? "";
      const episodeMatch = /\/media\/[^/?#]+\/(\d+)\/?$/i.exec(href);
      if (!episodeMatch) continue;
      const number = Number(episodeMatch[1]);
      if (Number.isInteger(number) && number > 0) numbers.add(number);
    }
  }

  return [...numbers].sort((a, b) => a - b).map(number => ({
    id: MAIN + "/media/" + slug + "/" + number,
    title: "Episodio " + number,
    season: 1,
    episode: number,
    thumbnailUrl: mediaId ? CDN + "/screenshots/" + mediaId + "/" + number + ".jpg" : undefined,
  }));
}


/** Decode the public Dean Edwards P.A.C.K.E.R. wrapper used by some embeds. */
function unpackPublicPacker(script: string): string {
  // Match the same Packer argument layout used by CloudStream's extractor.
  // The payload is greedy because escaped apostrophes may occur inside it.
  const match = /}\\s*\\(\\s*'(.*)',\\s*(\\d+),\\s*(\\d+),\\s*'(.*?)'\\.split\\('\\|'\\)/s.exec(script);
  if (!match) return script;
  const payload = match[1].replace(/\\\\'/g, "'");
  const radix = Number(match[2]);
  const count = Number(match[3]);
  const symbols = match[4].split("|");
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

async function requestEmbedHtml(url: string, referer: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)",
        Referer: referer,
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("El servidor de video respondió HTTP " + response.status);
    return await response.text();
  } catch (error) {
    if (controller.signal.aborted) throw new Error("El servidor de video agotó el límite de 8.5 segundos.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function extractPublicMp4UploadUrl(html: string): string | undefined {
  const unpacked = (html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [])
    .map(tag => tag.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, ""))
    .map(unpackPublicPacker)
    .join("\n");
  const patterns = [
    /player\.src\(\s*["']([^"']+)["']\s*\)/i,
    /player\.src\(\s*\{[\s\S]*?\bsrc\s*:\s*["']([^"']+)["']/i,
    /\bsrc\s*:\s*["'](https?:\/\/[^"']+)["']/i,
  ];
  for (const pattern of patterns) {
    const raw = pattern.exec(unpacked)?.[1]?.replace(/\\\//g, "/");
    if (!raw) continue;
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" && url.hostname && !/\/embed(?:-|\/)/i.test(url.pathname)) return url.toString();
    } catch { /* Ignore malformed or relative player values. */ }
  }
  return undefined;
}

/**
 * Native Roku catalogue adapter. Resolves public HLS manifests and ordinary
 * public MP4Upload embeds; it does not bypass DRM, login, tokens or access controls.
 */
export class AnimeAVProvider implements CloudStreamProvider {
  readonly id = "animeav";
  readonly name = "AnimeAV";

  async getHomeRows(): Promise<MediaRow[]> {
    const selected = CATEGORIES.slice(0, 4);
    const rows = await Promise.all(selected.map(async category => {
      const url = category.path === "/" ? MAIN : `${MAIN}/catalogo${category.path}`;
      try {
        const html = await requestHtml(url);
        return { id: `animeav-${category.id}`, title: category.title, items: parseCards(html).slice(0, 20) };
      } catch (error) {
        console.warn(`AnimeAV category ${category.id} failed`, error);
        return { id: `animeav-${category.id}`, title: category.title, items: [] };
      }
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

  async getPlaybackSources(mediaId: string, episodeId?: string): Promise<PlaybackSource[]> {
    // AnimeAV publica servidores SUB/DUB en el estado de la página del episodio.
    // Solo aceptamos URLs directas cuya respuesta sea una playlist HLS real.
    const seriesUrl = pageUrl(mediaId);
    const episodeUrl = episodeId && /^https:\/\//i.test(episodeId) ? episodeId : undefined;
    const target = episodeUrl ?? seriesUrl;
    if (!target) return [];
    try {
      if (!/^https:\/\/(?:www\.)?animeav1\.com\//i.test(target)) return [];
      const html = await requestHtml(target);
      const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
      const script = scripts
        .map(item => item.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, ""))
        .find(item => item.includes("embeds:")) ?? "";
      const embeds = script.split("embeds:")[1]?.split("downloads:")[0] ?? "";
      const languageBlocks = [...embeds.matchAll(/(SUB|DUB)\s*:\s*\[([^\]]*)\]/gi)];
      const serverPattern = /\{\s*server\s*:\s*"([^"]*)"\s*,\s*url\s*:\s*"([^"]*)"\s*\}/g;
      const sources = new Map<string, PlaybackSource>();

      for (const block of languageBlocks) {
        const language = block[1].toUpperCase();
        const sourceBlock = block[2];
        for (const match of sourceBlock.matchAll(serverPattern)) {
          const server = match[1];
          const rawUrl = match[2].replace(/\\\//g, "/");
          const host = /^https?:\/\/([^/:?#]+)/i.exec(rawUrl)?.[1]?.toLowerCase() ?? "";
          if (/mp4upload/i.test(server) || /mp4upload\.com/i.test(host)) {
            // MP4Upload exposes a public player embed. Follow its documented
            // player.src URL only; do not execute remote JavaScript or bypass
            // protected endpoints.
            try {
              const embedUrl = new URL(rawUrl);
              if (embedUrl.protocol !== "https:" || !/mp4upload\.com$/i.test(embedUrl.hostname)) continue;
              const canonicalEmbed = embedUrl.pathname.includes("embed-")
                ? embedUrl.toString()
                : "https://www.mp4upload.com/embed-" + /mp4upload\.com\/(?:file\/)?([A-Za-z0-9]+)/i.exec(rawUrl)?.[1] + ".html";
              if (canonicalEmbed.includes("undefined")) continue;
              const embedHtml = await requestEmbedHtml(canonicalEmbed, target);
              const directUrl = extractPublicMp4UploadUrl(embedHtml);
              if (!directUrl || sources.has(directUrl)) continue;
              sources.set(directUrl, {
                id: "animeav-" + language.toLowerCase() + "-mp4upload-" + sources.size,
                label: "AnimeAV · " + language + " · MP4",
                url: directUrl,
                mimeType: "video/mp4",
                headers: {
                  "User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)",
                  Referer: canonicalEmbed,
                },
              });
            } catch (error) {
              console.warn("Public MP4 embed resolution failed", error);
            }
            continue;
          }
          if (!host.includes("player.zilla") && server.toLowerCase() !== "hls") continue;
          const playlistUrl = rawUrl.replace("/play/", "/m3u8/");
          if (!/^https:\/\//i.test(playlistUrl) || sources.has(playlistUrl)) continue;

          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8500);
          let isPlaylist = false;
          try {
            const response = await fetch(playlistUrl, {
              headers: {
                Accept: "application/vnd.apple.mpegurl,application/x-mpegURL,*/*",
                "User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)",
                Referer: target,
              },
              signal: controller.signal,
            });
            if (response.ok) {
              const body = (await response.text()).trimStart();
              isPlaylist = body.startsWith("#EXTM3U") &&
                (/#EXT-X-(?:STREAM-INF|I-FRAMES-ONLY)/i.test(body) || /#EXTINF:/i.test(body));
            }
          } catch (error) {
            console.warn("AnimeAV HLS playlist preflight failed", error);
          } finally {
            clearTimeout(timer);
          }

          if (!isPlaylist) {
            console.warn("AnimeAV HLS endpoint did not return an M3U8 playlist", playlistUrl);
            continue;
          }
          sources.set(playlistUrl, {
            id: "animeav-" + language.toLowerCase() + "-hls-" + sources.size,
            label: "AnimeAV · " + language + " · HLS",
            url: playlistUrl,
            mimeType: "application/vnd.apple.mpegurl",
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)",
              Accept: "application/vnd.apple.mpegurl,application/x-mpegURL,*/*",
              Referer: target,
              "Sec-Fetch-Site": "same-origin",
            },
          });
        }
      }

      // Add any additional direct MP4/HLS URLs explicitly published in the page.
      // Keeping these alongside Zilla playlists gives the user another route if
      // one valid manifest is rejected by the Roku decoder or CDN.
      for (const url of findPublishedMediaUrls(html, target)) {
        if (sources.has(url)) continue;
        const isHls = /\.m3u8(?:$|[?#])/i.test(url);
        sources.set(url, {
          id: "animeav-direct-" + sources.size,
          label: "AnimeAV · " + (isHls ? "HLS directo" : "MP4 directo"),
          url,
          mimeType: isHls ? "application/vnd.apple.mpegurl" : "video/mp4",
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)",
            Accept: "application/vnd.apple.mpegurl,application/x-mpegURL,*/*",
            Referer: target,
            "Sec-Fetch-Site": "same-origin",
          },
        });
      }
      return [...sources.values()];
    } catch (error) {
      console.warn("AnimeAV source lookup failed", error);
      return [];
    }
  }
  async getDetails(mediaId: string): Promise<AnimeDetails | undefined> {
    const url = pageUrl(mediaId);
    if (!url) return undefined;
    return readDetails(await requestHtml(url));
  }
}

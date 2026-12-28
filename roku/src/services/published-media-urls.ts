/**
 * Finds only direct media URLs published in page markup or page data.
 * It intentionally ignores iframe/player endpoints and never decodes tokens.
 */
export function findPublishedMediaUrls(html: string, baseUrl: string): string[] {
  const normalized = html
    .replace(/\\\//g, "/")
    .replace(/\\u0026/gi, "&")
    .replace(/&amp;/gi, "&")
    .replace(/&#x2f;/gi, "/")
    .replace(/&#47;/g, "/");
  const candidates = new Set<string>();
  const add = (raw?: string) => {
    if (!raw) return;
    let value = raw.trim().replace(/^["']|["']$/g, "");
    if (!value) return;
    if (value.startsWith("//")) value = "https:" + value;
    else if (value.startsWith("/")) {
      const origin = /^https:\/\/[^/]+/i.exec(baseUrl)?.[0];
      if (!origin) return;
      value = origin + value;
    }
    if (!/^https:\/\//i.test(value) || !/\.(?:m3u8|mp4|mpd)(?:$|[?#])/i.test(value)) return;
    candidates.add(value);
  };

  // Native video/source and explicit media-valued data attributes only.
  for (const tag of normalized.matchAll(/<(?:video|source|meta)\b[^>]*>/gi)) {
    const raw = tag[0];
    const attrs = raw.matchAll(/\b(?:src|content|data-src|data-hls|data-video|data-file)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi);
    for (const attr of attrs) add(attr[1] ?? attr[2] ?? attr[3]);
  }

  // Some sites serialize direct HLS/MP4 URLs in public JSON page state.
  // Match only URLs whose path has a media extension; never iframe URLs.
  const urlPattern = /https?:\\?\/\\?\/[^\s"'<>\\]+?\.(?:m3u8|mp4|mpd)(?:\?[^\s"'<>\\]*)?(?:#[^\s"'<>\\]*)?/gi;
  for (const match of normalized.matchAll(urlPattern)) add(match[0].replace(/\\\//g, "/"));

  return [...candidates];
}

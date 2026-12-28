import type { PlaybackSource } from "./media";

export type RokuStreamFormat = "hls" | "mp4" | "dash" | "ism" | "mkv";

const EXTENSION_FORMATS: Record<string, RokuStreamFormat> = {
  m3u8: "hls",
  mp4: "mp4",
  mpd: "dash",
  ism: "ism",
  ismv: "ism",
  mkv: "mkv",
};

export function inferStreamFormat(source: PlaybackSource): RokuStreamFormat | undefined {
  // A concrete manifest/file suffix is more reliable than a server's Content-Type.
  // Embed hosts frequently return generic or stale MIME types for redirected media.
  const pathname = source.url.split("#")[0].split("?")[0];
  if (/\.ism\/manifest$/i.test(pathname)) return "ism";
  const extension = pathname.split("/").pop()?.split(".").pop()?.toLowerCase();
  const fromUrl = extension ? EXTENSION_FORMATS[extension] : undefined;
  if (fromUrl) return fromUrl;

  const explicit = source.mimeType?.toLowerCase();
  if (explicit?.includes("mpegurl")) return "hls";
  if (explicit?.includes("dash+xml")) return "dash";
  if (explicit?.includes("mp4")) return "mp4";
  if (explicit?.includes("matroska")) return "mkv";
  return undefined;
}

/** True only for stream formats exposed by Roku's SceneGraph Video node. */
export function isRokuPlayableSource(source: PlaybackSource): boolean {
  if (validatePlaybackSource(source).length > 0) return false;
  const format = inferStreamFormat(source);
  return format === "mp4" || format === "hls" || format === "dash" || format === "ism" || format === "mkv";
}

export function validatePlaybackSource(source: PlaybackSource): string[] {
  const errors: string[] = [];
  if (!/^https?:\/\//i.test(source.url)) {
    return ["La URL de reproducción no es válida. Roku solo admite HTTP o HTTPS."];
  }
  if (!inferStreamFormat(source)) {
    errors.push("No se pudo identificar un formato compatible de reproducción.");
  }
  return errors;
}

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
  const explicit = source.mimeType?.toLowerCase();
  if (explicit?.includes("mpegurl")) return "hls";
  if (explicit?.includes("dash+xml")) return "dash";
  if (explicit?.includes("mp4")) return "mp4";
  if (explicit?.includes("matroska")) return "mkv";

  const pathname = source.url.split("#")[0].split("?")[0];
  const extension = pathname.split("/").pop()?.split(".").pop()?.toLowerCase();
  return extension ? EXTENSION_FORMATS[extension] : undefined;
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

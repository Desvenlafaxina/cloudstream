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

  try {
    const pathname = new URL(source.url).pathname;
    const extension = pathname.split(".").pop()?.toLowerCase();
    return extension ? EXTENSION_FORMATS[extension] : undefined;
  } catch {
    return undefined;
  }
}

export function validatePlaybackSource(source: PlaybackSource): string[] {
  const errors: string[] = [];
  let parsed: URL;
  try {
    parsed = new URL(source.url);
  } catch {
    return ["La URL de reproducción no es válida."];
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    errors.push("Roku solo recibirá fuentes HTTP o HTTPS.");
  }
  if (!inferStreamFormat(source)) {
    errors.push("No se pudo identificar un formato compatible de reproducción.");
  }
  if (source.headers && Object.keys(source.headers).length > 0) {
    errors.push("Las cabeceras personalizadas requieren una adaptación específica al reproductor Roku.");
  }
  return errors;
}

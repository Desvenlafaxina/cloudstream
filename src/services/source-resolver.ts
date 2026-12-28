import type { CloudStreamProvider } from "../domain/provider";
import type { MediaCard, PlaybackSource } from "../domain/media";
import { isRokuPlayableSource, validatePlaybackSource } from "../domain/stream-format";

export interface SourceResolution {
  sources: PlaybackSource[];
  errors: string[];
  rejected: Array<{ label: string; reason: string }>;
}

const LOOKUP_TIMEOUT_MS = 12000;

function withTimeout<T>(work: Promise<T>, providerName: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    work,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(providerName + ": tiempo de espera agotado al buscar fuentes.")), LOOKUP_TIMEOUT_MS);
    }),
  ]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

function sourceKey(source: PlaybackSource): string {
  const headers = Object.entries(source.headers ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => key.toLowerCase() + ":" + value)
    .join("|");
  return source.url.trim() + "|" + headers;
}

function normalizeSource(source: PlaybackSource, providerName: string, index: number): PlaybackSource {
  const url = source.url.trim();
  return {
    ...source,
    id: source.id?.trim() || providerName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + index,
    label: source.label?.trim() || providerName + " · Fuente " + (index + 1),
    url,
    headers: source.headers ? { ...source.headers } : undefined,
    subtitles: source.subtitles?.filter(track => /^https?:\/\//i.test(track.url)).map(track => ({ ...track })),
  };
}

/**
 * General source resolver. It queries the title's direct provider first, then
 * every provider that explicitly supports title matching. It does not scrape
 * arbitrary pages, decode protected embeds, or bypass access controls.
 */
export class SourceResolver {
  async resolve(
    item: Pick<MediaCard, "id" | "title" | "year" | "providerId">,
    providers: CloudStreamProvider[],
    episodeId?: string,
    onUpdate?: (resolution: SourceResolution) => void,
  ): Promise<SourceResolution> {
    const errors: string[] = [];
    const rejected: SourceResolution["rejected"] = [];
    const candidates: Array<{ provider: CloudStreamProvider; lookup: () => Promise<PlaybackSource[]> }> = [];
    const direct = providers.find(provider => provider.id === item.providerId);

    if (direct) {
      candidates.push({
        provider: direct,
        lookup: () => direct.getPlaybackSources(item.id, episodeId),
      });
    } else if (item.providerId) {
      errors.push("No está instalado el proveedor " + item.providerId + ".");
    }

    for (const provider of providers) {
      if (!provider.findSourcesForTitle || provider.id === direct?.id) continue;
      candidates.push({
        provider,
        lookup: () => provider.findSourcesForTitle!(item.title, item.year),
      });
    }

    const unique = new Map<string, PlaybackSource>();
    const buildResolution = (): SourceResolution => {
      const rejected: SourceResolution["rejected"] = [];
      const playable: PlaybackSource[] = [];
      for (const source of unique.values()) {
        const validation = validatePlaybackSource(source);
        if (validation.length) {
          rejected.push({ label: source.label, reason: validation.join(" ") });
        } else if (!isRokuPlayableSource(source)) {
          rejected.push({ label: source.label, reason: "Formato no compatible con el reproductor Roku." });
        } else {
          playable.push(source);
        }
      }
      return { sources: playable, errors: [...new Set(errors)], rejected };
    };
    const publish = () => onUpdate?.(buildResolution());

    await Promise.all(candidates.map(async candidate => {
      try {
        const found = await withTimeout(candidate.lookup(), candidate.provider.name);
        const sources = found.map((source, index) => normalizeSource(source, candidate.provider.name, index));
        errors.push(...(candidate.provider.getLastLookupErrors?.() ?? []).map(error => candidate.provider.name + ": " + error));
        for (const source of sources) {
          const key = sourceKey(source);
          if (!unique.has(key)) unique.set(key, source);
        }
        publish();
      } catch (error) {
        errors.push(candidate.provider.name + ": " + (error instanceof Error ? error.message : String(error)));
        publish();
      }
    }));

    return buildResolution();
  }
}

export const sourceResolver = new SourceResolver();

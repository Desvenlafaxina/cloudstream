import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

const BASE = "https://raw.githubusercontent.com/ticolibre/NuvioFeed/main";
const CATALOGS: Array<[string, string]> = [
  ["movie/trending-movies", "Tendencias · Películas"],
  ["series/trending-series", "Tendencias · Series"],
  ["series/crunchyroll", "Crunchyroll"],
  ["movie/a24", "A24"],
  ["movie/searchlight", "Searchlight Pictures"],
  ["movie/focus", "Focus Features"],
  ["movie/neon", "NEON"],
  ["movie/blumhouse", "Blumhouse"],
  ["movie/shudder", "Shudder"],
  ["movie/cannes", "Cannes · Palma de Oro"],
  ["movie/sundance", "Sundance"],
  ["movie/best-picture-winners", "Óscar · Mejor película"],
  ["movie/best-picture-nominees", "Óscar · Nominadas"],
  ["movie/ghibli", "Studio Ghibli"],
  ["movie/globes-drama", "Globos de Oro · Drama"],
  ["movie/bafta-best-film", "BAFTA · Mejor película"],
  ["movie/spirit-best-feature", "Independent Spirit"],
  ["series/mappa", "MAPPA"],
  ["movie/sxsw-narrative", "SXSW"],
  ["movie/top-2020s", "Top películas 2020"],
  ["movie/top-2010s", "Top películas 2010"],
  ["movie/top-2000s", "Top películas 2000"],
  ["movie/top-1990s", "Top películas 90"],
  ["movie/top-1980s", "Top películas 80"],
  ["series/top-2020s-series", "Top series 2020"],
  ["series/top-2010s-series", "Top series 2010"],
  ["series/top-2000s-series", "Top series 2000"],
  ["series/top-1990s-series", "Top series 90"],
  ["series/top-1980s-series", "Top series 80"],
  ["series/top-anime-series", "Top anime"],
  ["movie/top-horror-1990s-now", "Terror · 1990–hoy"],
  ["movie/top-drama-1990s-now", "Drama · 1990–hoy"],
  ["movie/top-docs-2000s-now", "Documentales"],
  ["movie/top-animated-2000s-now", "Animación"],
];

type Meta = {
  id?: string; type?: string; name?: string; poster?: string; background?: string;
  description?: string; releaseInfo?: string; genres?: string[];
  app_extras?: { ratings?: { tmdb?: { rating?: string } } };
  videos?: Array<{ id?: string; season?: number; episode?: number; title?: string; name?: string; released?: string }>;
};
type CrossEpisode = { providerId: string; mediaId: string; episodeId: string };
const INDEX_TTL = 6 * 60 * 60 * 1000;
const HOME_CATALOG_LIMIT = 16;
const catalogCache = new Map<string, { at: number; items: Meta[] }>();
let indexCache: { at: number; items: Meta[] } | undefined;

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/\s+/g, " ");
}
function searchTitleVariants(title: string): string[] {
  const normalized = normalize(title);
  const variants = new Set<string>([title]);
  // Search endpoints differ in punctuation and accent handling. Include a
  // plain query and a version without a leading article to broaden discovery.
  if (normalized) variants.add(normalized);
  const withoutArticle = title.replace(/^\s*(?:the|a|an|el|la|los|las|un|una)\s+/i, "").trim();
  if (withoutArticle && withoutArticle !== title) variants.add(withoutArticle);
  // NuvioFeed localizes this TMDB entry, while source catalogs commonly retain
  // its original English release title.
  if (normalized === normalize("Spider-Man: Un nuevo día") || normalized === normalize("Spider-Man: Brand New Day")) {
    variants.add("Spider-Man: Brand New Day");
    variants.add("Spider-Man Brand New Day");
  }
  return [...variants];
}
function titleScore(left: string, right: string): number {
  const a = normalize(left), b = normalize(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return Math.min(a.length, b.length) / Math.max(a.length, b.length) * 0.96;
  const aa = new Set(a.split(" ").filter(token => token.length > 1));
  const bb = new Set(b.split(" ").filter(token => token.length > 1));
  if (!aa.size || !bb.size) return 0;
  let common = 0;
  for (const token of aa) if (bb.has(token)) common++;
  const recall = common / aa.size, precision = common / bb.size;
  return precision + recall === 0 ? 0 : 2 * precision * recall / (precision + recall);
}
function mediaType(meta: Meta): MediaCard["type"] {
  return meta.type === "series" ? "series" : "movie";
}
function toCard(meta: Meta): MediaCard | undefined {
  if (!meta.id || !meta.name) return undefined;
  const year = meta.releaseInfo?.slice(0, 4);
  const rating = meta.app_extras?.ratings?.tmdb?.rating;
  return {
    id: "catalogogeneral:" + (meta.type === "series" ? "series" : "movie") + ":" + meta.id,
    providerId: "catalogogeneral",
    title: meta.name,
    posterUrl: meta.poster,
    backdropUrl: meta.background,
    overview: meta.description,
    year: year && /^\d{4}$/.test(year) ? Number(year) : undefined,
    rating,
    type: mediaType(meta),
    language: "es",
    genres: meta.genres,
  };
}
function parseId(id: string): { type: string; id: string } | undefined {
  const match = /^catalogogeneral:(movie|series):(.+)$/.exec(id);
  return match ? { type: match[1], id: match[2] } : undefined;
}
async function getJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
    if (!response.ok) throw new Error("Catálogo General HTTP " + response.status);
    return await response.json() as T;
  } finally { clearTimeout(timer); }
}
async function fetchCatalog(path: string): Promise<Meta[]> {
  const cached = catalogCache.get(path);
  if (cached && Date.now() - cached.at < 30 * 60 * 1000) return cached.items;
  try {
    const data = await getJson<{ metas?: Meta[] }>(BASE + "/catalog/" + path + ".json");
    const items = data.metas ?? [];
    if (items.length) catalogCache.set(path, { at: Date.now(), items });
    return items;
  } catch (error) {
    console.warn("Catálogo General category failed", path, error);
    return cached?.items ?? [];
  }
}
async function fetchMeta(type: string, id: string): Promise<Meta | undefined> {
  try {
    const data = await getJson<{ meta?: Meta }>(BASE + "/meta/" + type + "/" + encodeURIComponent(id) + ".json");
    if (data.meta?.name) return data.meta;
  } catch (error) {
    console.warn("Catálogo General detail failed; using catalog index", id, error);
  }
  // Some NuvioFeed entries are present in catalog JSON but have no individual
  // /meta document. Keep their title/year so source matching can still proceed.
  const indexed = (await buildIndex()).find(item =>
    item.id === id && (item.type === type || (!item.type && type === "movie"))
  );
  return indexed;
}
async function buildIndex(): Promise<Meta[]> {
  if (indexCache && Date.now() - indexCache.at < INDEX_TTL) return indexCache.items;
  const pages = await Promise.all(CATALOGS.map(([path]) => fetchCatalog(path)));
  const unique = new Map<string, Meta>();
  for (const item of pages.flat()) if (item.id) unique.set((item.type ?? "movie") + ":" + item.id, item);
  const items = [...unique.values()];
  if (items.length) indexCache = { at: Date.now(), items };
  return items;
}
function encodeCross(value: CrossEpisode): string {
  return "catalogogeneral-episode:" + encodeURIComponent(JSON.stringify(value));
}
function decodeCross(value: string): CrossEpisode | undefined {
  if (!value.startsWith("catalogogeneral-episode:")) return undefined;
  try { return JSON.parse(decodeURIComponent(value.slice("catalogogeneral-episode:".length))) as CrossEpisode; }
  catch { return undefined; }
}

export class CatalogoGeneralProvider implements CloudStreamProvider {
  readonly id = "catalogogeneral";
  readonly name = "Catálogo General";
  private lastLookupErrors: string[] = [];
  private readonly matchCache = new Map<string, {
    at: number;
    matches: Array<{ provider: CloudStreamProvider; card: MediaCard }>;
    errors: string[];
  }>();
  private readonly matchRequests = new Map<string, Promise<Array<{ provider: CloudStreamProvider; card: MediaCard }>>>();
  getLastLookupErrors(): string[] { return [...this.lastLookupErrors]; }

  constructor(private readonly getProviders: () => CloudStreamProvider[]) {}

  async getHomeRows(): Promise<MediaRow[]> {
    const rows = await Promise.all(CATALOGS.slice(0, HOME_CATALOG_LIMIT).map(async ([path, title]) => ({
      id: "catalogogeneral-" + path.replace("/", "-"),
      title,
      items: (await fetchCatalog(path)).map(toCard).filter((item): item is MediaCard => !!item),
    })));
    return rows.filter(row => row.items.length > 0);
  }

  async search(query: string): Promise<MediaCard[]> {
    const needle = normalize(query);
    if (!needle) return [];
    return (await buildIndex())
      .filter(item => normalize(item.name ?? "").includes(needle))
      .sort((a, b) => Number(b.app_extras?.ratings?.tmdb?.rating ?? 0) - Number(a.app_extras?.ratings?.tmdb?.rating ?? 0))
      .slice(0, 60).map(toCard).filter((item): item is MediaCard => !!item);
  }

  private async findMatches(title: string, year?: number, series = false): Promise<Array<{ provider: CloudStreamProvider; card: MediaCard }>> {
    const wanted = normalize(title);
    if (!wanted) { this.lastLookupErrors = []; return []; }
    const providers = this.getProviders().filter(provider => provider.id !== this.id);
    const variants = searchTitleVariants(title);
    const key = [wanted, year ?? "", series ? "series" : "movie", variants.map(normalize).join("|"),
      providers.map(provider => provider.id).sort().join(",")].join("::");
    const cached = this.matchCache.get(key);
    if (cached && Date.now() - cached.at < (cached.matches.length ? 5 * 60 * 1000 : 20 * 1000)) {
      this.lastLookupErrors = [...cached.errors];
      return cached.matches;
    }
    const pending = this.matchRequests.get(key);
    if (pending) return pending;

    const request = (async () => {
      const errors: string[] = [];
      const results = await Promise.all(providers.map(async provider => {
        try {
          const responses = await Promise.all(variants.map(async term => {
            try {
              const found = await provider.search(term);
              errors.push(...(provider.getLastLookupErrors?.() ?? []).map(error => provider.name + " búsqueda: " + error));
              return found;
            } catch (error) {
              errors.push(provider.name + " («" + term + "»): " + (error instanceof Error ? error.message : String(error)));
              return [];
            }
          }));
          const uniqueCards = new Map<string, MediaCard>();
          for (const card of responses.flat()) if (!uniqueCards.has(card.id)) uniqueCards.set(card.id, card);
          const acceptsType = (card: MediaCard) => series
            ? card.type !== "movie"
            : card.type !== "series";
          let candidates = [...uniqueCards.values()].filter(acceptsType);
          const rankCandidates = () => candidates.map(card => {
            const candidateTitle = card.title.replace(/\s*\(?\d{4}\)?$/, "");
            const score = Math.max(...variants.map(term => titleScore(term, candidateTitle)));
            const yearKnown = year != null && card.year != null;
            const yearMatches = !yearKnown || card.year === year;
            // NuvioFeed names are localized while provider catalogs often keep
            // their original release title. Keep a wider shortlist, but penalize
            // a known year mismatch so similarly named remakes do not dominate.
            const adjusted = score + (yearKnown && yearMatches ? 0.04 : 0) - (yearKnown && !yearMatches ? 0.20 : 0);
            return { card, score: Math.max(0, Math.min(1, adjusted)) };
          }).filter(item => item.score >= (wanted.split(" ").length === 1 ? 0.84 : 0.64))
            .sort((a, b) => b.score - a.score);
          let ranked = rankCandidates();
          if (!ranked.length) {
            try {
              const rows = await provider.getHomeRows();
              for (const card of rows.flatMap(row => row.items)) {
                if (!uniqueCards.has(card.id)) uniqueCards.set(card.id, card);
              }
              candidates = [...uniqueCards.values()].filter(acceptsType);
              ranked = rankCandidates();
            } catch (error) {
              errors.push(provider.name + " home catalog: " + (error instanceof Error ? error.message : String(error)));
            }
          }
          const best = ranked.slice(0, 3);
          if (!best.length) errors.push(provider.name + ": no se encontró una coincidencia fiable para «" + title + "» entre " + candidates.length + " resultados.");
          // A provider can list alternate cuts, localized titles or duplicate
          // catalog entries. Keep a small ranked shortlist so a dead first
          // result does not hide another playable match from the same source.
          return best.map(item => ({ provider, card: item.card, score: item.score }));
        } catch (error) {
          errors.push(provider.name + ": " + (error instanceof Error ? error.message : String(error)));
          return undefined;
        }
      }));
      const matches = results.flat().filter(
        (item): item is { provider: CloudStreamProvider; card: MediaCard; score: number } => !!item
      ).sort((a, b) => b.score - a.score).slice(0, 24)
        .map(({ provider, card }) => ({ provider, card }));
      this.lastLookupErrors = [...new Set(errors)];
      this.matchCache.set(key, { at: Date.now(), matches, errors: [...this.lastLookupErrors] });
      if (this.matchCache.size > 80) {
        const oldest = [...this.matchCache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 20);
        for (const [oldKey] of oldest) this.matchCache.delete(oldKey);
      }
      return matches;
    })();
    this.matchRequests.set(key, request);
    try { return await request; }
    finally { this.matchRequests.delete(key); }
  }
  async getEpisodes(mediaId: string): Promise<MediaEpisode[]> {
    this.lastLookupErrors = [];
    const parsed = parseId(mediaId);
    if (!parsed || parsed.type !== "series") return [];
    const meta = await fetchMeta(parsed.type, parsed.id);
    const matches = await this.findMatches(meta?.name ?? "", meta?.releaseInfo ? Number(meta.releaseInfo.slice(0, 4)) : undefined, true);
    // A single matching provider is not authoritative: it may have a broken
    // episode endpoint while another provider has working episodes. Keep each
    // provider's real episode identity so playback can route to that provider.
    const results = await Promise.all(matches.map(async match => {
      try {
        const episodes = await match.provider.getEpisodes(match.card.id);
        this.lastLookupErrors.push(...(match.provider.getLastLookupErrors?.() ?? []).map(error => match.provider.name + ": " + error));
        return episodes.map(episode => {
          const metadataEpisode = meta?.videos?.find(video =>
            video.season === episode.season && video.episode === episode.episode
          );
          const displayTitle = metadataEpisode?.title ?? metadataEpisode?.name ?? episode.title;
          return {
            ...episode,
            title: episodes.length > 0 ? displayTitle + " · " + match.provider.name : displayTitle,
            id: encodeCross({ providerId: match.provider.id, mediaId: match.card.id, episodeId: episode.id }),
          };
        });
      } catch (error) {
        this.lastLookupErrors.push(match.provider.name + " episodios: " + (error instanceof Error ? error.message : String(error)));
        return [];
      }
    }));
    const unique = new Map<string, MediaEpisode>();
    for (const episode of results.flat()) {
      const key = episode.id;
      if (!unique.has(key)) unique.set(key, episode);
    }
    return [...unique.values()];
  }

  async getPlaybackSources(mediaId: string, episodeId?: string): Promise<PlaybackSource[]> {
    this.lastLookupErrors = [];
    const cross = episodeId ? decodeCross(episodeId) : undefined;
    if (cross) {
      const provider = this.getProviders().find(item => item.id === cross.providerId);
      if (!provider) {
        this.lastLookupErrors = ["No está disponible el proveedor de episodios " + cross.providerId + "."];
        return [];
      }
      try {
        const sources = await provider.getPlaybackSources(cross.mediaId, cross.episodeId);
        const providerErrors = provider.getLastLookupErrors?.() ?? [];
        this.lastLookupErrors.push(...providerErrors.map(error => provider.name + ": " + error));
        if (!sources.length && !providerErrors.length) this.lastLookupErrors.push(provider.name + ": no devolvió fuentes para el episodio seleccionado.");
        return sources;
      } catch (error) {
        this.lastLookupErrors = [provider.name + " episodio: " + (error instanceof Error ? error.message : String(error))];
        return [];
      }
    }
    const parsed = parseId(mediaId);
    if (!parsed) {
      this.lastLookupErrors.push("El identificador no pertenece a Catálogo General.");
      return [];
    }
    // Series playback must carry the exact cross-provider episode identity
    // produced by getEpisodes(). Never silently substitute episode one when
    // the caller has not selected a concrete episode.
    if (parsed.type === "series") {
      this.lastLookupErrors.push(episodeId
        ? "El episodio seleccionado no contiene una ruta de proveedor válida."
        : "Selecciona un episodio antes de solicitar la reproducción de esta serie.");
      return [];
    }
    const meta = await fetchMeta(parsed.type, parsed.id);
    const title = meta?.name?.trim();
    if (!title) {
      this.lastLookupErrors.push("No se pudo recuperar el título de metadatos para buscar fuentes.");
      return [];
    }
    const matches = await this.findMatches(title, meta?.releaseInfo ? Number(meta.releaseInfo.slice(0, 4)) : undefined, parsed.type === "series");
    const sources = await Promise.all(matches.map(async ({ provider, card }) => {
      try {
        const found = await provider.getPlaybackSources(card.id);
        const providerErrors = provider.getLastLookupErrors?.() ?? [];
        this.lastLookupErrors.push(...providerErrors.map(error => provider.name + " · " + card.title + ": " + error));
        if (!found.length && !providerErrors.length) {
          this.lastLookupErrors.push(provider.name + " · " + card.title + ": no devolvió fuentes de reproducción.");
        }
        return found;
      } catch (error) {
        this.lastLookupErrors.push(provider.name + " · " + card.title + ": " + (error instanceof Error ? error.message : String(error)));
        return [];
      }
    }));
    return sources.flat();
  }
}

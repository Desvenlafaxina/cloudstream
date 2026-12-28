import type { CloudStreamProvider, MediaRow, RokuAbortSignal } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

function withinTenSeconds<T>(work: Promise<T>, providerName: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${providerName}: tiempo de espera agotado (15 s).`)), 15000);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer!));
}

/** Roku adapters only; Android .cs3/DEX plugins cannot run in Roku SceneGraph. */
export class ProviderRegistry {
  private readonly providers = new Map<string, CloudStreamProvider>();
  private searchErrors: string[] = [];
  private readonly searchCache = new Map<string, { at: number; items: MediaCard[]; errors: string[] }>();
  private readonly searchRequests = new Map<string, Promise<MediaCard[]>>();
  private homeErrors: string[] = [];
  private homeDiagnostics: Array<{ name: string; count: number; error?: string }> = [];

  getSearchErrors(): string[] { return [...this.searchErrors]; }
  getHomeErrors(): string[] { return [...this.homeErrors]; }
  getHomeDiagnostics(): Array<{ name: string; count: number; error?: string }> { return this.homeDiagnostics.map(item => ({ ...item })); }

  register(provider: CloudStreamProvider): void {
    if (!provider.id.trim()) throw new Error("Provider id is required.");
    if (this.providers.has(provider.id)) throw new Error(`Provider already registered: ${provider.id}`);
    this.providers.set(provider.id, provider);
    this.searchCache.clear();
  }
  get(providerId: string): CloudStreamProvider | undefined { return this.providers.get(providerId); }
  getAll(): CloudStreamProvider[] { return [...this.providers.values()]; }
  unregister(providerId: string): boolean {
    const removed = this.providers.delete(providerId);
    if (removed) this.searchCache.clear();
    return removed;
  }
  list(): ReadonlyArray<Pick<CloudStreamProvider, "id" | "name">> {
    return [...this.providers.values()].map(({ id, name }) => ({ id, name }));
  }

  async getHomeRows(signal?: RokuAbortSignal): Promise<MediaRow[]> {
    this.homeErrors = [];
    const providers = [...this.providers.values()];
    const results = await Promise.all(providers.map(async provider => {
      try {
        const rows = await withinTenSeconds(provider.getHomeRows(signal), provider.name);
        const count = rows.reduce((sum, row) => sum + row.items.length, 0);
        return { rows, diagnostic: { name: provider.name, count } };
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        this.homeErrors.push(`${provider.name}: ${detail}`);
        console.warn(`Provider ${provider.id} home failed`, error);
        return { rows: [], diagnostic: { name: provider.name, count: 0, error: detail } };
      }
    }));
    this.homeDiagnostics = results.map(result => result.diagnostic);
    return results.flatMap(result => result.rows);
  }

  async search(query: string, signal?: RokuAbortSignal, onUpdate?: (items: MediaCard[], errors: string[]) => void): Promise<MediaCard[]> {
    const normalized = query.trim();
    if (!normalized) return [];
    const key = normalized.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
    const cached = this.searchCache.get(key);
    if (cached && Date.now() - cached.at < (cached.items.length ? 45 * 1000 : 12 * 1000)) {
      this.searchErrors = [...cached.errors];
      onUpdate?.(cached.items, [...cached.errors]);
      return cached.items;
    }
    const pending = this.searchRequests.get(key);
    if (pending) {
      const items = await pending;
      onUpdate?.(items, this.getSearchErrors());
      return items;
    }
    const request = (async () => {
      const errors: string[] = [];
      const providers = [...this.providers.values()];
      const results: MediaCard[][] = providers.map(() => []);
      const publish = () => onUpdate?.(results.flat(), [...new Set(errors)]);
      await Promise.all(providers.map(async (provider, index) => {
        try { results[index] = await withinTenSeconds(provider.search(normalized, signal), provider.name); }
        catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          errors.push(`${provider.name}: ${detail}`);
          console.warn(`Provider ${provider.id} search failed`, error);
        }
        publish();
      }));
      const items = results.flat();
      this.searchErrors = [...new Set(errors)];
      this.searchCache.set(key, { at: Date.now(), items, errors: [...this.searchErrors] });
      if (this.searchCache.size > 100) {
        const oldest = [...this.searchCache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 25);
        for (const [oldKey] of oldest) this.searchCache.delete(oldKey);
      }
      return items;
    })();
    this.searchRequests.set(key, request);
    try { return await request; }
    finally { this.searchRequests.delete(key); }
  }

  async getEpisodes(mediaId: string, signal?: RokuAbortSignal): Promise<MediaEpisode[]> {
    const results = await Promise.all([...this.providers.values()].map(provider =>
      withinTenSeconds(provider.getEpisodes(mediaId, signal), provider.name).catch(() => []),
    ));
    return results.flat();
  }

  async getPlaybackSources(mediaId: string, episodeId?: string, signal?: RokuAbortSignal): Promise<PlaybackSource[]> {
    const results = await Promise.all([...this.providers.values()].map(provider =>
      withinTenSeconds(provider.getPlaybackSources(mediaId, episodeId, signal), provider.name).catch(() => []),
    ));
    return results.flat();
  }
}

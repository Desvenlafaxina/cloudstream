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
  private homeErrors: string[] = [];
  private homeDiagnostics: Array<{ name: string; count: number; error?: string }> = [];

  getSearchErrors(): string[] { return [...this.searchErrors]; }
  getHomeErrors(): string[] { return [...this.homeErrors]; }
  getHomeDiagnostics(): Array<{ name: string; count: number; error?: string }> { return this.homeDiagnostics.map(item => ({ ...item })); }

  register(provider: CloudStreamProvider): void {
    if (!provider.id.trim()) throw new Error("Provider id is required.");
    if (this.providers.has(provider.id)) throw new Error(`Provider already registered: ${provider.id}`);
    this.providers.set(provider.id, provider);
  }
  get(providerId: string): CloudStreamProvider | undefined { return this.providers.get(providerId); }
  getAll(): CloudStreamProvider[] { return [...this.providers.values()]; }
  unregister(providerId: string): boolean { return this.providers.delete(providerId); }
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

  async search(query: string, signal?: RokuAbortSignal): Promise<MediaCard[]> {
    const normalized = query.trim();
    if (!normalized) return [];
    this.searchErrors = [];
    const results = await Promise.all([...this.providers.values()].map(async provider => {
      try { return await withinTenSeconds(provider.search(normalized, signal), provider.name); }
      catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        this.searchErrors.push(`${provider.name}: ${detail}`);
        console.warn(`Provider ${provider.id} search failed`, error);
        return [];
      }
    }));
    return results.flat();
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

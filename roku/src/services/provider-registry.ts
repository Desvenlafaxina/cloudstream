import type { CloudStreamProvider, MediaRow, RokuAbortSignal } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

/**
 * Providers must be explicitly implemented for Roku.
 * This registry intentionally does not download, execute, or load Android .cs3/DEX plugins.
 */
export class ProviderRegistry {
  private readonly providers = new Map<string, CloudStreamProvider>();
  private searchErrors: string[] = [];

  getSearchErrors(): string[] { return [...this.searchErrors]; }

  register(provider: CloudStreamProvider): void {
    if (!provider.id.trim()) throw new Error("Provider id is required.");
    if (this.providers.has(provider.id)) {
      throw new Error(`Provider already registered: ${provider.id}`);
    }
    this.providers.set(provider.id, provider);
  }

  get(providerId: string): CloudStreamProvider | undefined {
    return this.providers.get(providerId);
  }

  unregister(providerId: string): boolean {
    return this.providers.delete(providerId);
  }

  list(): ReadonlyArray<Pick<CloudStreamProvider, "id" | "name">> {
    return [...this.providers.values()].map(({ id, name }) => ({ id, name }));
  }

  async getHomeRows(signal?: RokuAbortSignal): Promise<MediaRow[]> {
    const results = await Promise.all(
      [...this.providers.values()].map(async provider => {
        try { return await provider.getHomeRows(signal); }
        catch (error) {
          console.warn(`Provider ${provider.id} home failed`, error);
          return [];
        }
      }),
    );
    return results.flat();
  }

  async search(query: string, signal?: RokuAbortSignal): Promise<MediaCard[]> {
    const normalized = query.trim();
    if (!normalized) return [];
    this.searchErrors = [];
    const results = await Promise.all(
      [...this.providers.values()].map(async provider => {
        try { return await provider.search(normalized, signal); }
        catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          this.searchErrors.push(`${provider.name}: ${detail}`);
          console.warn(`Provider ${provider.id} search failed`, error);
          return [];
        }
      }),
    );
    return results.flat();
  }

  async getEpisodes(mediaId: string, signal?: RokuAbortSignal): Promise<MediaEpisode[]> {
    const results = await Promise.all(
      [...this.providers.values()].map(provider => provider.getEpisodes(mediaId, signal).catch(() => [])),
    );
    return results.flat();
  }

  async getPlaybackSources(
    mediaId: string,
    episodeId?: string,
    signal?: RokuAbortSignal,
  ): Promise<PlaybackSource[]> {
    const results = await Promise.all(
      [...this.providers.values()].map(provider =>
        provider.getPlaybackSources(mediaId, episodeId, signal).catch(() => []),
      ),
    );
    return results.flat();
  }
}

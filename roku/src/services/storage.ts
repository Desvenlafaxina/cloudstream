/**
 * Persistent storage backed by Roku's device registry (RSG 2.0 runtime).
 * Keep payloads small: Roku's per-app registry is limited to roughly 32 KB.
 */
import { getRegistry } from "@roku-sdk/runtime/registry";
import type { MediaCard } from "../domain/media";

export interface KeyValueStorage {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface WatchProgress {
  mediaId: string;
  episodeId?: string;
  positionSeconds: number;
  durationSeconds?: number;
  updatedAt: number;
}

export interface UserPreferences {
  language: string;
  subtitleLanguage: string;
  autoplayNextEpisode: boolean;
  showAdultContent: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: "es",
  subtitleLanguage: "es",
  autoplayNextEpisode: true,
  showAdultContent: false,
};

export class RokuRegistryStorage implements KeyValueStorage {
  private sectionPromise = getRegistry().then(registry => registry.create("StreamBox"));

  async get<T>(key: string): Promise<T | undefined> {
    const section = await this.sectionPromise;
    const raw = section.read(key);
    if (typeof raw !== "string" || raw.length === 0) return undefined;
    try { return JSON.parse(raw) as T; }
    catch { return undefined; }
  }

  async set<T>(key: string, value: T): Promise<void> {
    const section = await this.sectionPromise;
    section.write(key, JSON.stringify(value));
    const registry = await getRegistry();
    await registry.flush();
  }

  async remove(key: string): Promise<void> {
    const section = await this.sectionPromise;
    section.delete(key);
    const registry = await getRegistry();
    await registry.flush();
  }
}

export class AppRepository {
  constructor(private readonly storage: KeyValueStorage) {}

  async getPreferences(): Promise<UserPreferences> {
    return { ...DEFAULT_PREFERENCES, ...(await this.storage.get<Partial<UserPreferences>>("preferences")) };
  }

  async savePreferences(preferences: UserPreferences): Promise<void> {
    await this.storage.set("preferences", preferences);
  }

  async getProgress(mediaId: string, episodeId?: string): Promise<WatchProgress | undefined> {
    const all = await this.storage.get<WatchProgress[]>("watch-progress") ?? [];
    return all.find(item => item.mediaId === mediaId && item.episodeId === episodeId);
  }

  async saveProgress(progress: WatchProgress): Promise<void> {
    const all = await this.storage.get<WatchProgress[]>("watch-progress") ?? [];
    const next = all.filter(item => !(item.mediaId === progress.mediaId && item.episodeId === progress.episodeId));
    next.push({ ...progress, updatedAt: Date.now() });
    await this.storage.set("watch-progress", next.slice(-30));
  }

  async getFavorites(): Promise<MediaCard[]> {
    return (await this.storage.get<MediaCard[]>("favorites")) ?? [];
  }

  async setFavorite(item: MediaCard, favorite: boolean): Promise<void> {
    const favorites = (await this.getFavorites()).filter(saved => saved.id !== item.id);
    if (favorite) favorites.unshift({
      id: item.id, title: item.title.slice(0, 100), providerId: item.providerId, type: item.type,
      posterUrl: item.posterUrl, backdropUrl: item.backdropUrl, overview: item.overview,
      year: item.year, rating: item.rating, language: item.language, genres: item.genres,
    });
    await this.storage.set("favorites", favorites.slice(0, 20));
  }

  async getHistory(): Promise<MediaCard[]> {
    return (await this.storage.get<MediaCard[]>("watch-history")) ?? [];
  }

  async addHistory(item: MediaCard): Promise<void> {
    const history = (await this.getHistory()).filter(saved => saved.id !== item.id);
    history.unshift({
      id: item.id, title: item.title, providerId: item.providerId, type: item.type,
      posterUrl: item.posterUrl, overview: item.overview, year: item.year, rating: item.rating,
      language: item.language, genres: item.genres,
    });
    await this.storage.set("watch-history", history.slice(0, 15));
  }
}

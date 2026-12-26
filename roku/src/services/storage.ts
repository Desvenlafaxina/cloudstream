/**
 * Storage boundary for Roku persistence.
 *
 * The Android SharedPreferences/DataStore implementation cannot be reused.
 * Bind this interface to Roku's supported registry/storage API after validating
 * the exact RSG 2.0 runtime surface on the target firmware.
 */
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
    const next = all.filter(item =>
      !(item.mediaId === progress.mediaId && item.episodeId === progress.episodeId),
    );
    next.push({ ...progress, updatedAt: Date.now() });
    await this.storage.set("watch-progress", next);
  }

  async getFavorites(): Promise<string[]> {
    return (await this.storage.get<string[]>("favorites")) ?? [];
  }

  async setFavorite(mediaId: string, favorite: boolean): Promise<void> {
    const favorites = new Set(await this.getFavorites());
    if (favorite) favorites.add(mediaId);
    else favorites.delete(mediaId);
    await this.storage.set("favorites", [...favorites]);
  }
}

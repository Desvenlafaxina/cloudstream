import { ProviderRegistry } from "./provider-registry";
import { TmdbMovieProvider, TmdbSeriesProvider } from "./tmdb-movie-provider";
import { TvMazeProvider } from "./tvmaze-provider";
import { KitsuProvider } from "./kitsu-provider";
import { AnimeAVProvider } from "./animeav-provider";
import { GnulaHDProvider } from "./gnulahd-provider";
import { FlixLatamProvider } from "./flixlatam-provider";
import { OpenMediaProvider } from "./open-media-provider";
import { InternetArchiveProvider } from "./internet-archive-provider";
import { InvidiousProvider } from "./invidious-provider";
import { DailymotionProvider } from "./dailymotion-provider";
import { HttpJsonProvider, type JsonProviderConfig } from "./http-json-provider";
import { getImportedProviderConfigs, saveImportedProviderConfigs } from "./provider-config-store";
import catalogConfig from "../config/catalog.json";

const registry = new ProviderRegistry();
registry.register(new OpenMediaProvider());
registry.register(new InternetArchiveProvider());
registry.register(new InvidiousProvider());
registry.register(new DailymotionProvider());
const apiKey = typeof catalogConfig.tmdbApiKey === "string" ? catalogConfig.tmdbApiKey : "";
if (apiKey.trim()) {
  registry.register(new TmdbMovieProvider(apiKey));
  registry.register(new TmdbSeriesProvider(apiKey));
}
registry.register(new TvMazeProvider());
registry.register(new KitsuProvider());
registry.register(new AnimeAVProvider());
registry.register(new GnulaHDProvider());
registry.register(new FlixLatamProvider());

let importedLoad: Promise<void> | undefined;

/** Loads generated provider configs once per app session and restores them after reboot. */
export function ensureImportedProvidersLoaded(): Promise<void> {
  if (!importedLoad) {
    importedLoad = getImportedProviderConfigs().then(configs => {
      for (const config of configs) {
        if (registry.get(config.id)) continue;
        try { registry.register(new HttpJsonProvider(config)); }
        catch (error) { console.warn("Imported provider config rejected", config.id, error); }
      }
    }).catch(error => {
      importedLoad = undefined;
      console.warn("Could not restore imported Roku providers", error);
    });
  }
  return importedLoad;
}

export async function persistImportedProviders(configs: JsonProviderConfig[]): Promise<void> {
  const existing = await getImportedProviderConfigs();
  const merged = new Map<string, JsonProviderConfig>();
  for (const config of existing) merged.set(config.id, config);
  for (const config of configs) merged.set(config.id, config);
  await saveImportedProviderConfigs([...merged.values()]);
  for (const config of configs) {
    if (registry.get(config.id)) registry.unregister(config.id);
    registry.register(new HttpJsonProvider(config));
  }
}

export { registry as catalogProviders };

import { ProviderRegistry } from "./provider-registry";
import { TmdbMovieProvider, TmdbSeriesProvider } from "./tmdb-movie-provider";
import { TvMazeProvider } from "./tvmaze-provider";
import { KitsuProvider } from "./kitsu-provider";
import { AnimeAVProvider } from "./animeav-provider";
import { GnulaHDProvider } from "./gnulahd-provider";
import { LaMovieProvider } from "./lamovie-provider";
import { FlixLatamProvider } from "./flixlatam-provider";
import { HttpJsonProvider, type JsonProviderConfig } from "./http-json-provider";
import { getImportedProviderConfigs, saveImportedProviderConfigs } from "./provider-config-store";
import catalogConfig from "../config/catalog.json";

const registry = new ProviderRegistry();
const RETIRED_PROVIDER_TERMS = [
  "youtube", "invidious", "twitch", "dailymotion",
  "internet-archive", "internet archive", "open-media",
];
function isRetiredProvider(config: Pick<JsonProviderConfig, "id" | "name">): boolean {
  const identity = (config.id + " " + config.name).toLowerCase().replace(/[_]+/g, "-");
  return RETIRED_PROVIDER_TERMS.some(term => identity.includes(term));
}
const apiKey = typeof catalogConfig.tmdbApiKey === "string" ? catalogConfig.tmdbApiKey : "";
if (apiKey.trim()) {
  registry.register(new TmdbMovieProvider(apiKey));
  registry.register(new TmdbSeriesProvider(apiKey));
}
registry.register(new TvMazeProvider());
registry.register(new KitsuProvider());
registry.register(new AnimeAVProvider());
registry.register(new GnulaHDProvider());
registry.register(new LaMovieProvider());
registry.register(new FlixLatamProvider());

let importedLoad: Promise<void> | undefined;

/** Loads generated provider configs once per app session and restores them after reboot. */
export function ensureImportedProvidersLoaded(): Promise<void> {
  if (!importedLoad) {
    importedLoad = getImportedProviderConfigs().then(async configs => {
      const activeConfigs = configs.filter(config => !isRetiredProvider(config));
      if (activeConfigs.length !== configs.length) await saveImportedProviderConfigs(activeConfigs);
      for (const config of activeConfigs) {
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
  const existing = (await getImportedProviderConfigs()).filter(config => !isRetiredProvider(config));
  const merged = new Map<string, JsonProviderConfig>();
  for (const config of existing) merged.set(config.id, config);
  for (const config of configs.filter(config => !isRetiredProvider(config))) merged.set(config.id, config);
  await saveImportedProviderConfigs([...merged.values()]);
  for (const config of configs.filter(config => !isRetiredProvider(config))) {
    if (registry.get(config.id)) registry.unregister(config.id);
    registry.register(new HttpJsonProvider(config));
  }
}

export { registry as catalogProviders };

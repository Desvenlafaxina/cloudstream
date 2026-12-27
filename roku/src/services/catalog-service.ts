import { ProviderRegistry } from "./provider-registry";
import { TmdbMovieProvider, TmdbSeriesProvider } from "./tmdb-movie-provider";
import { TvMazeProvider } from "./tvmaze-provider";
import { KitsuProvider } from "./kitsu-provider";
import { OpenMediaProvider } from "./open-media-provider";
import catalogConfig from "../config/catalog.json";

const registry = new ProviderRegistry();
registry.register(new OpenMediaProvider());
const apiKey = typeof catalogConfig.tmdbApiKey === "string" ? catalogConfig.tmdbApiKey : "";
if (apiKey.trim()) {
  registry.register(new TmdbMovieProvider(apiKey));
  registry.register(new TmdbSeriesProvider(apiKey));
}
registry.register(new TvMazeProvider());
registry.register(new KitsuProvider());
registry.register(new OpenMediaProvider());

export { registry as catalogProviders };

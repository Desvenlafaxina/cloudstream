# CloudStream Roku

Roku-native port foundation for CloudStream v4.9.1. This is a separate Roku channel under `roku/`; the Android application remains unchanged.

## Target and toolchain

- Device target: JVC LT-55KB765, Roku OS 16.0 (reported hardware ID LD94X)
- RSG 2.0 TypeScript SDK
- Node.js 24+, pnpm 11

## Catalog providers

The home screen now has category filters for All, Movies, Series and Anime.

- **TVmaze**: public series metadata, search and episode lists. It does not provide video streams.
- **Kitsu**: public anime metadata, search and episode lists. It does not provide video streams.
- **TMDB**: Spanish-language movie metadata, trending/popular rows and search. Requires a personal TMDB v3 API key.
- **Dailymotion**: secondary public-video catalog; a playable source is offered only when its player metadata endpoint returns a Roku-compatible stream.
- **Custom JSON API**: optional integration for a service you own or are authorized to use, configured in `src/config/providers.json`.

### Enable the movie catalog

1. Create a TMDB account and request a v3 API key through TMDB's developer settings.
2. Put the key in `src/config/catalog.json`:
   ```json
   {
     "tmdbApiKey": "YOUR_TMDB_V3_API_KEY"
   }
   ```
3. Rebuild the Roku package. The key is included in the client app, so use a read-only key and do not treat it as a secret.

TVmaze and Kitsu metadata catalogs do not need a key. If TMDB is not configured, the Movies filter will be empty.

## Playback and rights

The movie, TVmaze and Kitsu integrations are **metadata catalogs**, not streaming providers. They show titles, descriptions, posters, years, ratings, categories and episode lists; they do not resolve copyrighted video streams. Playback requires a separate provider/API that is authorized to supply the actual stream. Dailymotion may return a playable public video, but it is not a complete film/series/anime streaming catalog.

Do not add scrapers for sites that distribute copyrighted works without authorization. The Roku app does not execute Android CloudStream `.cs3`/DEX extensions; providers must be ported individually to Roku.

## Development

From this directory:

```sh
corepack enable
corepack prepare pnpm@11 --activate
pnpm install
pnpm build
```

A push to the configured branch runs GitHub Actions, which type-checks/builds the Roku package and uploads `cloudstream-roku-sideload` as a workflow artifact. To install, use Roku Developer Mode and the web installer on the same network; USB only stores/transfers the ZIP and does not install it directly.

## Implemented

- RSG 2.0 TypeScript anchor-node entry point and native Roku Video player.
- Home/Search/Favorites/Settings navigation and category filters.
- Public catalog adapters for TMDB movies (key required), TVmaze series and Kitsu anime.
- Search across registered providers, metadata details and episode lists.
- Dailymotion secondary public-video adapter and configurable authorized JSON API adapter.
- Roku-native HLS/MP4 playback path, HTTP headers and sidecar subtitle metadata.

## Remaining limitations

- Favorites and recent watch history use Roku's persistent registry; playback position and full preference controls remain future work.
- Posters are represented in catalog data; a polished poster-grid UI and full remote-focus/navigation pass remain.
- Metadata providers do not provide video playback. Authorized playback integrations must be supplied separately.
- Physical installation, remote navigation, subtitles, codecs and real playback still require testing on the JVC TV.
- This is not a pixel-perfect Android CloudStream reproduction.

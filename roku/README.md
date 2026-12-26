# CloudStream Roku

Roku-native port foundation for the CloudStream v4.9.1 project. This is a separate Roku channel under `roku/`; the Android application remains unchanged.

## Target and toolchain

- Device target: JVC LT-55KB765, Roku OS 16.0 (reported hardware ID LD94X)
- RSG 2.0 TypeScript SDK
- Node.js 24+
- pnpm 11
- Roku developer mode enabled; device and development computer on the same network

Roku setup: https://developer.roku.com/dev/docs/rsg-sdk-standing-docs-getting-started-first-app

## Development

From this directory:

```sh
corepack enable
corepack prepare pnpm@11 --activate
pnpm install
pnpm type-check
pnpm build
```

To deploy to a Roku device, configure the device credentials/IP using the official `rk` tooling and run `pnpm dev`.

## Implemented

- RSG 2.0 TypeScript anchor-node entry point.
- Remote-first main menu (Home, Search, Favorites, Settings).
- Platform-neutral media and episode models.
- Provider contract, registry, and configurable HTTP JSON adapter.
- Native Internet Archive and Dailymotion provider adapters for catalog/search/source resolution.
- Home catalog and search results wired to configured providers.
- Title details, episode selection, and source selection wired to provider responses.
- HTTP(S) stream validation and format detection for Roku Video's documented HLS, MP4, DASH, ISM and MKV formats.
- Native Roku Video-node playback component with trick-play, HTTP headers, and sidecar subtitle tracks.
- Repository contract for preferences, favorites and watch progress.
- Port status and unverified work tracked in [PORT_STATUS.md](./PORT_STATUS.md).

## Important limitations

This is not an APK conversion. Android Views/Compose, Media3/ExoPlayer, Android storage and Android DEX/`.cs3` extensions cannot execute on Roku. Every provider must be ported to the Roku provider interface. The storage contract still needs a concrete Roku registry adapter. The original CloudStream screens have not yet been reproduced pixel-for-pixel.

The Roku Video node only supports formats/codecs and DRM combinations supported by the device firmware. The player maps provider HTTP headers to Roku content metadata and registers sidecar SRT/TTML/DFXP subtitle tracks. DRM support still requires per-provider and device testing. Internet Archive rights vary by item; verify its license/rights statement. Dailymotion videos remain subject to uploader rights and Dailymotion's terms.

## Configure an authorized provider

Edit `src/config/providers.json` and add one or more `JsonProviderConfig` objects. The configured API must return the response shapes described in `src/services/http-json-provider.ts` and `src/services/provider-config.example.json`. The base URL should end in `/`. Never commit API keys or private tokens; use a provider service you own or are authorized to access. An empty configuration means the app will correctly show an empty catalog. This adapter does not execute Android CloudStream extensions.

Only connect providers and streams you are authorized to access. Preserve CloudStream's GPL-3.0 notices and source-distribution obligations when distributing a derivative.

## Validation status

No SDK install, type-check, package build, sideload, or physical-TV playback test has been completed from this environment. A GitHub Actions workflow is included to run the SDK checks after dependencies are installed.

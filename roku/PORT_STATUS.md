# Port status — 2026-12-26

## Implemented in this branch
- RSG 2.0 TypeScript anchor-node bootstrap and remote-first top-level navigation.
- Roku-specific media, episode, route and provider contracts.
- Provider registry with per-provider error isolation.
- Configurable HTTP JSON provider adapter for authorized APIs.\n- Native Internet Archive provider using Advanced Search and metadata APIs.\n- Native Dailymotion provider using public catalog and player metadata APIs.\n- Home catalog, search, title details, episode and source selection wired to provider responses.\n- Stream-format detection and source validation.
- Roku Video-node playback surface with native trick-play UI, per-source HTTP headers and sidecar subtitle tracks.\n- Sidecar subtitle track mapping and per-source HTTP headers through Roku content metadata.
- Playback session state machine.
- Persistence repository contract for preferences, favorites and watch progress.
- GitHub Actions validation workflow.

## Not complete / not verified
- No real catalog/provider endpoints have been supplied or ported; the JSON adapter is a contract, not a working content source by itself.
- The RSG SDK has not been installed or compiled in this environment.
- No deployment to the JVC LT-55KB765 has been performed.
- No production Roku storage adapter is connected yet.
- Android .cs3/DEX plugins cannot run on Roku.
- CloudStream's Android home, detail, search, episode and settings screens have not yet been visually reproduced.
- Playback formats, custom headers, sidecar subtitles, audio tracks, DRM and codecs remain device tests.

## Required before calling the port complete
1. Configure at least one authorized JSON provider API or port an individual provider.
2. Connect provider results to home, search, details and episode screens.
3. Wire Video events and watch progress into AppRepository.
4. Implement the Roku storage adapter.
5. Rebuild the CloudStream screen hierarchy and remote focus behavior.
6. Finally install Node.js 24+ / pnpm 11, run `pnpm install`, `pnpm type-check`, `pnpm build`, and sideload to the TV.

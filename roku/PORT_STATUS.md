# Port status — 2026-12-26

## Implemented in this branch
- RSG 2.0 TypeScript anchor-node bootstrap.
- Remote-first navigation shell with Home, Search, Favorites and Settings sections.
- Roku-specific media, episode, route and provider contracts.
- Provider registry with per-provider error isolation.
- Stream-format detection and source validation.
- Roku Video-node playback surface with native trick-play and captions UI.
- Persistence repository contract for preferences, favorites and watch progress.

## Not complete / not verified
- The RSG SDK has not been installed or compiled in this environment.
- No deployment to the JVC LT-55KB765 has been performed.
- No production Roku storage adapter is connected yet.
- No Roku provider has been ported; Android .cs3/DEX plugins cannot run on Roku.
- CloudStream's Android home, detail, search, episode and settings screens have not yet been visually reproduced.
- Playback of HLS/DASH/MP4, subtitle behavior, audio tracks, DRM and codec support remain device tests.

## Required next validation
1. Run `pnpm install` using Node.js 24+ and pnpm 11.
2. Run `pnpm type-check` and `pnpm build`.
3. Fix SDK/API mismatches reported by the installed beta SDK.
4. Implement and test the Roku storage adapter.
5. Port one provider with permission to access its content, then verify source formats on the target TV.
6. Rebuild the CloudStream screen hierarchy against the original Android resources and test remote focus on-device.

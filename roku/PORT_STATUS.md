# Port status — 2026-12-26

## Current state
- Roku RSG 2.0 TypeScript project scaffold and native Video player are present.
- Internet Archive is no longer registered as a default catalog provider.
- Dailymotion remains as a secondary public-video provider.
- The JSON provider adapter is available for services whose APIs and streams the user is authorized to access.
- GitHub Actions now type-checks, builds, packages the generated Roku package directory as a sideload ZIP, and uploads it as a workflow artifact.

## Not complete / not verified
- No successful SDK type-check or build has yet been observed for this branch.
- No sideload ZIP has been produced or downloaded yet.
- The current UI is a functional foundation, not a visual reproduction of CloudStream's Android interface.
- Favorites, persistent settings and watch history are not wired to Roku storage.
- There is no configured catalog provider for movies, series or anime. Dailymotion is a secondary public-video source and is not a substitute for the catalog the user requested.
- No physical TV installation, playback, remote-focus, subtitle or codec test has been completed.
- Android .cs3/DEX plugins cannot run on Roku; providers must be separately ported. Only sources with authorization to distribute/access the content can be integrated.

## Build pipeline
A push to `roku-port/rsg2-foundation` runs the workflow. If it succeeds, download the `cloudstream-roku-sideload` artifact from the run's Artifacts section. The ZIP is prepared for Roku developer-mode sideloading; it is not a USB installer.

## Required before calling the port complete
1. Integrate authorized catalog/provider APIs for Spanish-language movies, series and anime.
2. Finish CloudStream-like category/language browsing and remote-focus UI.
3. Implement Roku persistence for favorites, preferences and watch progress.
4. Pass CI, sideload to the JVC LT-55KB765, and verify real playback on-device.

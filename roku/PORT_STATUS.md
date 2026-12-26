# Port status — 2026-12-26

## Implemented
- Roku RSG 2.0 app foundation and native Video player.
- Category navigation for all, movies, series and anime, plus search and title details.
- TVmaze public series metadata/search/episode adapter.
- Kitsu public anime metadata/search/episode adapter.
- TMDB Spanish-language movie metadata/search adapter; requires a v3 API key in `src/config/catalog.json`.
- Dailymotion secondary public-video adapter.
- GitHub Actions pipeline to type-check, build, package and upload a sideload ZIP.

## Verified
- GitHub Actions run `52020944684` completed successfully, including build, ZIP creation and artifact upload.
- Artifact `cloudstream-roku-sideload` was created for that earlier commit. It does not contain the newer catalog changes yet.

## Not complete / not verified
- The new catalog-provider changes have not yet passed CI.
- TMDB movies remain disabled until a key is added to `src/config/catalog.json`.
- TVmaze/Kitsu/TMDB provide metadata and episode listings, not video streams. Playback requires a separate authorized source provider.
- Favorites, persistent settings and watch history are not wired to Roku storage.
- Poster-grid presentation and full remote-focus navigation still need refinement.
- No physical TV installation, playback, subtitle or codec test has been completed. The user will perform the TV test.
- Android `.cs3`/DEX plugins cannot run on Roku; providers must be ported individually. Only authorized sources can be integrated.

## Build pipeline
A push to `roku-port/rsg2-foundation` runs the workflow. On success, download the `cloudstream-roku-sideload` artifact from the run's Artifacts section. This ZIP is for Roku Developer Mode sideloading; it is not a USB installer.

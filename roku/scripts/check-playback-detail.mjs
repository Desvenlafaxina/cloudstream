import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [router, providers, player, config, nativePlayer, extensions, cards, home, side, app, animeav, search, library, settings] = await Promise.all([
  read("../src/screens/ContentRouter.tsx"),
  read("../src/services/catalog-service.ts"),
  read("../src/screens/PlayerScreen.tsx"),
  read("../roku-config.ts"),
  read("../src/components/player-screen.tsx"),
  read("../src/screens/ExtensionsScreen.tsx"),
  read("../src/components/PosterCard.tsx"),
  read("../src/screens/HomeScreen.tsx"),
  read("../src/components/SideMenu.tsx"),
  read("../src/components/cloudstream-app.tsx"),
  read("../src/services/animeav-provider.ts"),
  read("../src/screens/SearchScreen.tsx"),
  read("../src/screens/LibraryScreen.tsx"),
  read("../src/screens/SettingsScreen.tsx"),
]);

assert.match(router, /import \{ Show \} from "@roku-sdk\/solid"/);
assert.match(router, /<Show when=\{props\.route\.item\.playbackStatus \?\? "none"\} keyed>/);
assert.match(router, /<DetailScreen[\s\S]*item=\{\(props\.route as Extract<Route, \{ name: "detail" \}>\)\.item\}/);
assert.ok(!/OpenMediaProvider/.test(providers), "Open Media native adapter remains disabled");
assert.match(providers, /"youtube", "twitch"/);
assert.ok(!/InvidiousProvider|DailymotionProvider/.test(providers), "No native adapter is registered unless implemented and verified");
assert.match(providers, /"internet-archive", "internet archive", "open-media"/);
assert.match(providers, /"tvmaze", "tv-maze", "kitsu", "tmdb"/);
assert.ok(!/TvMazeProvider|KitsuProvider/.test(providers), "TVMaze and Kitsu must not be registered");
assert.ok(!/TmdbMovieProvider|TmdbSeriesProvider/.test(providers), "TMDB must remain temporarily disabled as a non-playable catalogue source");
for (const retiredCatalog of ["tvmaze-provider.ts", "kitsu-provider.ts"]) {
  await assert.rejects(read("../src/services/" + retiredCatalog), retiredCatalog + " must be removed");
}
assert.match(providers, /configs\.filter\(config => !isRetiredProvider\(config\)\)/);
const catalogService = await read("../src/services/catalog-service.ts");
const retiredTerms = catalogService.split("const RETIRED_PROVIDER_TERMS = [")[1]?.split("];")[0] ?? "";
assert.ok(!/invidious|dailymotion/i.test(retiredTerms), "Invidious and Dailymotion must not be excluded by the retired-provider filter");
assert.match(catalogService, /configs\.filter\(config => !isRetiredProvider\(config\)\)/);
for (const retiredFile of ["open-media-provider.ts"]) {
  await assert.rejects(read("../src/services/" + retiredFile), retiredFile + " must be removed");
}

assert.match(player, /savedPosition >= 0 && savedPosition <= 12 \* 60 \* 60/);
assert.match(player, /VOLVER A LA PELÍCULA/);
assert.match(config, /build_version:\s*239/);
assert.match(player, /focusId=\{props\.initialFocusId\}/);
assert.ok(!/useFocusable|focusRef\(node\)/.test(nativePlayer), "Native KeyHandler must be the sole focus owner during playback");
assert.match(nativePlayer, /focusable=\{false\}/);
assert.match(nativePlayer, /<KeyHandler[\s\S]*gainFocus>/);
assert.match(nativePlayer, /enableUI=\{false\}/);
assert.match(nativePlayer, /enableTrickPlay=\{false\}/);
assert.match(nativePlayer, /MAX_VOD_SECONDS/);
assert.match(nativePlayer, /value > MAX_VOD_SECONDS/);
assert.match(nativePlayer, /content=\{/);
assert.match(nativePlayer, /<VideoContentNode/);
assert.ok(!/streamformat=\s*\{/.test(nativePlayer), "Do not pass unsupported streamformat to VideoContentNode");
assert.match(nativePlayer, /audioTrack=\{selectedAudioTrack\(\)\}/);
assert.match(nativePlayer, /SELECCIÓN AUTOMÁTICA NATIVA DE AUDIO/);
assert.match(nativePlayer, /onAvailableAudioTracks=/);
assert.match(nativePlayer, /onCurrentAudioTrack=/);
assert.match(nativePlayer, /subtitleTrack=\{selectedSubtitleTrack\(\)\}/);
assert.match(nativePlayer, /onAvailableSubtitleTracks=/);
assert.match(nativePlayer, /onCurrentSubtitleTrack=/);
assert.match(nativePlayer, /case "up":/);
assert.match(nativePlayer, /function formatClock/);
assert.match(nativePlayer, /formatClock\(positionSeconds\(\)\)/);
assert.match(nativePlayer, /focusedControl\(\)/);
assert.match(nativePlayer, /activateControl\(focusedControl\(\)\)/);
assert.match(nativePlayer, /text="−15 s"/);
assert.match(nativePlayer, /text=\{currentState\(\) === "playing" \? "PAUSAR"/);
assert.match(nativePlayer, /text="AUDIO"/);
assert.match(nativePlayer, /text="SUBTÍTULOS"/);
assert.match(nativePlayer, /1780 \* positionSeconds\(\) \/ durationSeconds\(\)/);
assert.match(nativePlayer, /Number.isFinite\(reportedDuration\) && reportedDuration > 0/);
assert.match(nativePlayer, /seamlessAudioTrackSelection=\{true\}/);
assert.match(nativePlayer, /info\.video >= 3/);
assert.match(nativePlayer, /audioClockDiagnosticState/);
await assert.rejects(read("../src/components/player-screen (4).tsx"), "Experimental duplicate player must not remain in the build source tree");
assert.match(nativePlayer, /httpHeaders=\{httpHeaders\}/);
assert.ok(animeav.includes('"User-Agent": "Mozilla/5.0 (compatible; StreamBox Roku)"'));
assert.match(animeav, /item.includes\("embeds:"\)/);

assert.match(animeav, /function unpackPublicPacker/);
assert.match(animeav, /function extractPublicMp4UploadUrl/);
assert.match(animeav, /export async function resolvePublicMp4Upload/);
assert.match(animeav, /resolvePublicMp4Upload\(rawUrl, target\)/);
assert.match(animeav, /resolvePublicVoeSources\(rawUrl, target, language\)/);
assert.match(animeav, /getLastLookupErrors\(\): string\[\]/);
assert.match(animeav, /this\.lastLookupErrors = \[\]/);
assert.match(animeav, /no publicó fuentes directas compatibles con Roku/);
assert.match(animeav, /Public VOE source resolution failed/);
assert.match(animeav, /voe-mp4/);
assert.match(animeav, /animeav-.*mp4upload-/);
assert.match(animeav, /Public MP4 embed resolution failed/);

const catalogGeneral = await read("../src/services/catalogogeneral-provider.ts");
assert.match(providers, /CatalogoGeneralProvider/);
assert.match(providers, /registry.register\(new CatalogoGeneralProvider/);
assert.match(home, /category === "CatalogoGeneral"/);
assert.match(home, /providerId === "catalogogeneral"/);
assert.match(catalogGeneral, /NuvioFeed/);
assert.match(catalogGeneral, /title\.replace\(\/\^\\s\*\(\?:the\|a\|an\|el\|la\|los\|las\|un\|una\)\\s\+\/i/);
assert.match(catalogGeneral, /getHomeRows/);
assert.match(catalogGeneral, /findMatches/);
assert.match(catalogGeneral, /wanted\.split\(" "\)\.length === 1 \? 0\.84/);
assert.match(catalogGeneral, /0\.64/);
assert.match(catalogGeneral, /metadataEpisode\?\.title/);
assert.match(catalogGeneral, /ranked\.slice\(0, 3\)/);
assert.match(catalogGeneral, /results\.flat\(\)/);
assert.match(catalogGeneral, /Promise\.all\(matches\.map\(async match/);
assert.match(catalogGeneral, /match\.provider\.getEpisodes\(match\.card\.id\)/);
assert.match(catalogGeneral, /async getEpisodes\(mediaId: string\): Promise<MediaEpisode\[\]> \{\s*this\.lastLookupErrors = \[\]/);
assert.match(catalogGeneral, /async getPlaybackSources\(mediaId: string, episodeId\?: string\): Promise<PlaybackSource\[\]> \{\s*this\.lastLookupErrors = \[\]/);
assert.match(nativePlayer, /lastSeekAt/);
assert.match(nativePlayer, /Math\.round\(target\)/);
assert.match(nativePlayer, /seekMode=\{VideoSeekMode\.Accurate\}/);
assert.match(nativePlayer, /case "fastforward": setControlsVisible\(true\); seekBy\(15\)/);
assert.match(nativePlayer, /case "rewind": setControlsVisible\(true\); seekBy\(-15\)/);

const gnula = await read("../src/services/gnulahd-provider.ts");
assert.match(gnula, /function decodeBase64Ascii/);
assert.match(gnula, /function cards\(html:string,defaultType\?:CloudStreamMediaType\)/);
assert.match(gnula, /cards\(await get\(BASE\+path\),fallbackType\)/);
assert.match(gnula, /tvshow\|tv-show\|temporada\|episodio\|episode/);
assert.match(gnula, /const paired=candidates\.map/);
assert.match(gnula, /function xorDecodePlayer/);
assert.match(gnula, /wp-json\/gnrd\/v1\/player/);
assert.match(gnula, /X-Requested-With.*gnrd/);
assert.match(gnula, /pageUrl=target\.split\("\?"\)/);
assert.match(gnula, /if\(!suppliedKey\?\.length\)return undefined/);
assert.match(gnula, /data-id/);
assert.match(gnula, /data-t/);
assert.match(gnula, /resolvePublicMediaEmbed/);
assert.match(gnula, /this\.lastLookupErrors\.push\("Servidor "\+serverName/);
assert.match(gnula, /const num=/);
assert.match(gnula, /No se detectaron episodios en la ficha pública de GnulaHD/);
assert.ok(gnula.includes('get(BASE+"/?s="+encodeURIComponent(term))'), "Gnula must fall back to the public site search");
assert.ok(gnula.includes("const iframeTags=html.match(/<iframe\\b"), "Gnula must inspect public embed iframes");
assert.match(gnula, /resolvePublicMediaEmbed\(embedUrl,pageUrl\)/);
assert.match(catalogGeneral, /providerErrors = provider\.getLastLookupErrors/);
assert.match(catalogGeneral, /Selecciona un episodio antes de solicitar la reproducción/);

assert.match(animeav, /"Sec-Fetch-Site": "same-origin"/);
assert.match(animeav, /Accept: "application\/vnd\.apple\.mpegurl,application\/x-mpegURL,\*\/\*"/);
assert.match(nativePlayer, /onDownloadedSegment=/);
assert.match(nativePlayer, /onStreamingSegment=/);
assert.match(player, /playbackDiagnostic/);
assert.match(nativePlayer, /videoRef\.play\(\)/);
assert.match(nativePlayer, /onMount\(\(\) => \{[\s\S]*videoRef\.play\(\)/);
assert.ok(!/^\\s*control="play"/m.test(nativePlayer), "Playback must start imperatively after mount");
assert.match(extensions, /const ANDROID_PAGE_SIZE = 3/);
assert.match(extensions, /PORT NATIVO LISTO/);
assert.match(extensions, /visibleAndroidPlugins/);
assert.match(extensions, /ANALIZAR \.CS3/);
assert.match(extensions, /importAndroidCloudStreamRepository/);
assert.match(cards, /props\.focused\(\)/);
assert.match(home, /VER DETALLES/);
assert.match(home, /useFocusActions/);
assert.match(home, /createFocusHighlightPlugin\(\{ visible: gridRegionIsFocused, renderNode: false \}\)/);
assert.match(home, /onEdgeReached: edge =>/);
assert.match(home, /setFocus\(homeCategoryFocusRegionId\)/);
assert.match(home, /onUnhandledKey=\{\{ down: onPress\(\(\) => setFocus\(props\.gridFocusId\)\) \}\}/);
assert.match(router, /initialFocus=\{\(props\.route\.name === "Inicio" \|\| props\.route\.name === "Catálogo General"\) \? homeCategoryFocusRegionId : props\.screenFocusId\}/);
assert.match(search, /useFocusActions/);
assert.match(search, /cachedSearchResults/);
assert.match(search, /cachedSearchQuery/);
assert.match(search, /createFocusHighlightPlugin\(\{ visible: gridRegionIsFocused, renderNode: false \}\)/);
assert.match(library, /VOLVER AL INICIO/);
assert.match(settings, /VOLVER AL INICIO/);
const detail = await read("../src/screens/DetailScreen.tsx");
assert.match(detail, /FocusBoundary[\s\S]*focusId=\{episodeFocusRegionId\}[\s\S]*navigation="vertical"/);
assert.match(detail, /FocusBoundary[\s\S]*focusId=\{sourceFocusRegionId\}[\s\S]*navigation="horizontal"/);
assert.match(detail, /compact=\{true\}/);
assert.match(detail, /episodeWindowStart/);
assert.match(detail, /moveEpisodeWindow/);
assert.match(detail, /EPISODIOS/);
assert.ok(!/episodePageCount|episodePagerFocusIds/.test(detail), "Episode navigation must scroll continuously instead of using numbered pages");
assert.match(side, /STREAMBOX/);
assert.match(side, /HOME_GLYPH/);
assert.match(side, /SEARCH_GLYPH/);
assert.match(side, /props\.expanded \? 310 : 96/);
assert.match(side, /props\.expanded \? 310 : 96/);
assert.match(side, /Mi lista/);
assert.match(side, /Seguir viendo/);
assert.match(side, /onToggle/);
assert.ok(!/open\(\)/.test(side), "Sidebar width must not depend on a fake expansion toggle");
assert.match(app, /navigation="horizontal"/);
assert.match(side, /navigation="vertical"/);
assert.match(router, /props\.sidebarExpanded \? 335 : 120/);
assert.match(app, /sidebarExpanded/);
assert.match(library, /initialTab/);
assert.match(home, /createRowTitlePlugin/);
assert.match(home, /MAX_SHELF_ITEMS/);
assert.match(home, /TENDENCIAS AHORA/);
assert.match(home, /CONTINUAR VIENDO/);
assert.match(home, /CATÁLOGO GENERAL/);
assert.match(home, /grid.updateRows\(0, rows.length \? rows : \[\[\]\]\)/);
assert.ok(!/const GRID_COLUMNS = 5/.test(home), "Home must render horizontal shelves rather than a five-column poster grid");
assert.match(home, /category === "LaMovie"/);
assert.match(home, /label: "LAMOVIE", value: "LaMovie"/);
assert.match(providers, /registry\.register\(new LaMovieProvider\(\)\)/);
const lamovie = await read("../src/services/lamovie-provider.ts");
assert.match(lamovie, /wp-api\/v1/);
assert.match(lamovie, /function imageUrl/);
assert.match(lamovie, /poster_path/);
assert.match(lamovie, /poster_url/);
assert.match(catalogGeneral, /provider\.getHomeRows\(\)/);
assert.match(catalogGeneral, /Promise\.all\(matches\.map\(async match/);
assert.match(catalogGeneral, /match\.provider\.getEpisodes\(match\.card\.id\)/);
assert.match(lamovie, /image\.tmdb\.org\/t\/p/);
assert.match(lamovie, /\/listing\//);
assert.match(lamovie, /postType=any/);
assert.match(lamovie, /\/single\/episodes\/list/);
assert.match(lamovie, /\/player\?postId=/);
assert.match(lamovie, /player endpoint expects the selected episode post ID/);
assert.match(lamovie, /const postId = episode\?\.\[2\] \?\? parsed\.postId/);
assert.match(lamovie, /findPublishedMediaUrls/);
assert.match(lamovie, /value\.replace\(\/\^http:\/i, "https:"\)/);
assert.match(lamovie, /resolveVoePublic/);
assert.match(lamovie, /resolveVimeosPublic/);
assert.match(lamovie, /resolveVimeoPublic/);
assert.match(lamovie, /player\.vimeo\.com/);
assert.match(lamovie, /resolveHlsWish/);
assert.match(lamovie, /La API devuelve este embed de prueba/);
assert.match(lamovie, /Protected players, login walls and DRM flows are deliberately not bypassed/);

const rceDeploy = await read("../scripts/deploy-rce.ps1");
assert.ok(rceDeploy.includes("https://device.rce.roku.com/instance/$InstanceUuid/api/v0/ports/80/http/plugin_install"));
assert.match(rceDeploy, /Read-Host "Roku Cloud Emulator Personal Access Token" -AsSecureString/);
assert.match(rceDeploy, /Read-Host "Contraseña de Developer Mode del dispositivo virtual" -AsSecureString/);
assert.match(rceDeploy, /-Authentication Digest/);
assert.match(rceDeploy, /X-Authorization/);
assert.match(rceDeploy, /plugin_install/);
assert.match(rceDeploy, /HTTP 200/);
assert.ok(!rceDeploy.includes("RCE_TOKEN =") && !rceDeploy.includes("PASSWORD ="), "RCE credentials must not be hardcoded in the deployment helper");


console.log("StreamBox regression guard: OK");

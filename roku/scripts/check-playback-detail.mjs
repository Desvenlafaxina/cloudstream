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
assert.ok(!/OpenMediaProvider|InvidiousProvider|DailymotionProvider/.test(providers), "Retired providers must not be registered");
assert.match(providers, /"youtube", "invidious", "twitch", "dailymotion"/);
assert.match(providers, /"internet-archive", "internet archive", "open-media"/);
assert.match(providers, /"tvmaze", "tv-maze", "kitsu", "tmdb"/);
assert.ok(!/TvMazeProvider|KitsuProvider/.test(providers), "TVMaze and Kitsu must not be registered");
assert.ok(!/TmdbMovieProvider|TmdbSeriesProvider/.test(providers), "TMDB must remain temporarily disabled as a non-playable catalogue source");
for (const retiredCatalog of ["tvmaze-provider.ts", "kitsu-provider.ts"]) {
  await assert.rejects(read("../src/services/" + retiredCatalog), retiredCatalog + " must be removed");
}
assert.match(providers, /configs\.filter\(config => !isRetiredProvider\(config\)\)/);
for (const retiredFile of ["open-media-provider.ts", "invidious-provider.ts", "dailymotion-provider.ts"]) {
  await assert.rejects(read("../src/services/" + retiredFile), retiredFile + " must be removed");
}

assert.match(player, /savedPosition >= 0 && savedPosition <= 12 \* 60 \* 60/);
assert.match(player, /VOLVER A LA PELÍCULA/);
assert.match(config, /build_version:\s*\d+/);
assert.match(player, /focusId=\{props\.initialFocusId\}/);
assert.ok(!/useFocusable|focusRef\(node\)/.test(nativePlayer), "Native KeyHandler must be the sole focus owner during playback");
assert.match(nativePlayer, /focusable=\{false\}/);
assert.match(nativePlayer, /<KeyHandler[\s\S]*gainFocus>/);
assert.match(nativePlayer, /enableUI=\{false\}/);
assert.match(nativePlayer, /enableTrickPlay=\{true\}/);
assert.match(nativePlayer, /seekMode=\{VideoSeekMode\.Accurate\}/);
assert.match(nativePlayer, /MAX_VOD_SECONDS/);
assert.match(nativePlayer, /value > MAX_VOD_SECONDS/);
assert.match(nativePlayer, /content=\{/);
assert.match(nativePlayer, /<VideoContentNode/);
assert.match(nativePlayer, /streamformat=\{streamformat\}/, "Pass the detected stream format explicitly to VideoContentNode");
assert.match(nativePlayer, /videoFormat\?: string/, "Capture Roku's native video decoder format for diagnostics");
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
assert.match(nativePlayer, /1780 \* positionSeconds\(\) \/ durationSeconds\(\)/);
assert.match(nativePlayer, /reportedDuration > 0 \? reportedDuration : MAX_VOD_SECONDS/);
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
assert.match(animeav, /voe-mp4/);
assert.match(animeav, /animeav-.*mp4upload-/);
assert.match(animeav, /Public MP4 embed resolution failed/);

const gnula = await read("../src/services/gnulahd-provider.ts");
assert.match(gnula, /function decodeBase64Ascii/);
assert.match(gnula, /function xorDecodePlayer/);
assert.match(gnula, /wp-json\/gnrd\/v1\/player/);
assert.match(gnula, /X-Requested-With.*XMLHttpRequest/);
assert.match(gnula, /data-id/);
assert.match(gnula, /data-t/);
assert.match(gnula, /resolvePublicMediaEmbed/);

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
assert.match(router, /initialFocus=\{props\.route\.name === "Inicio" \? homeCategoryFocusRegionId : props\.screenFocusId\}/);
assert.match(search, /useFocusActions/);
assert.match(search, /cachedSearchResults/);
assert.match(search, /cachedSearchQuery/);
const registrySearch = await read("../src/services/provider-registry.ts");
assert.match(registrySearch, /onUpdate\?: \(items: MediaCard\[\], errors: string\[\]\) => void/);
assert.match(registrySearch, /const publish = \(\) => onUpdate\?\.\(results\.flat\(\)/);
assert.match(search, /catalogProviders\.search\(term, undefined, publishResults\)/);
assert.match(search, /resultados parciales · consultando otros catálogos/);
assert.match(search, /sequence !== searchSequence/);
assert.match(search, /createFocusHighlightPlugin\(\{ visible: gridRegionIsFocused, renderNode: false \}\)/);
assert.match(library, /VOLVER AL INICIO/);
assert.match(settings, /VOLVER AL INICIO/);
const detail = await read("../src/screens/DetailScreen.tsx");
assert.match(detail, /FocusBoundary[\s\S]*focusId=\{episodeFocusRegionId\}[\s\S]*navigation="horizontal"/);
assert.match(detail, /FocusBoundary[\s\S]*focusId=\{sourceFocusRegionId\}[\s\S]*navigation="horizontal"/);
assert.match(detail, /compact=\{true\}/);
assert.match(detail, /episodeWindowStart/);
assert.match(detail, /onUnhandledKey/);
assert.match(detail, /Episodios /);
assert.ok(!/episodePageCount|episodePagerFocusIds/.test(detail), "Episode navigation must scroll continuously instead of using numbered pages");
assert.match(side, /CINE · SERIES · ANIME/);
assert.match(app, /navigation="horizontal"/);
assert.match(side, /navigation="vertical"/);
assert.match(router, /translation=\{\[310, 42\]\}/);
assert.match(home, /const GRID_COLUMNS = 5/);
assert.match(home, /category === "LaMovie"/);
assert.match(home, /label: "LAMOVIE", value: "LaMovie"/);
assert.match(providers, /registry\.register\(new LaMovieProvider\(\)\)/);
const lamovie = await read("../src/services/lamovie-provider.ts");
assert.match(lamovie, /wp-api\/v1/);
assert.match(lamovie, /function imageUrl/);
assert.match(lamovie, /image\.tmdb\.org\/t\/p/);
assert.match(lamovie, /\/listing\//);
assert.match(lamovie, /\/single\/episodes\/list/);
assert.match(lamovie, /\/player\?postId=/);
assert.match(lamovie, /const postId = episode\?\.\[1\] \?\? parsed\.postId/);
assert.match(lamovie, /findPublishedMediaUrls/);
assert.match(lamovie, /value\.replace\(\/\^http:\/i, "https:"\)/);
assert.match(lamovie, /resolveVoePublic/);
assert.match(lamovie, /resolveVimeosPublic/);
assert.match(lamovie, /resolveHlsWish/);
assert.match(lamovie, /La API devuelve este embed de prueba/);
assert.match(lamovie, /Protected players, login walls and DRM flows are deliberately not bypassed/);

assert.ok(lamovie.includes("\\.(?:mp4|m3u8|mpd)"), "LaMovie must recognize MP4, HLS and DASH URLs");
assert.ok(lamovie.includes("application/dash+xml"), "LaMovie must label DASH manifests correctly");
assert.ok((lamovie.match(/\(\?:m3u8\|mpd\|mp4\)/g) ?? []).length >= 2, "LaMovie embed extraction must recognize direct MP4 URLs as well as HLS and DASH");
const catalogGeneral = await read("../src/services/catalogogeneral-provider.ts");
assert.ok(catalogGeneral.includes(".slice(0, 8)"), "Catalogo General must evaluate more provider matches");
assert.ok(catalogGeneral.includes('card.type !== "movie"') && catalogGeneral.includes('card.type !== "series"'), "Catalogo General must preserve movie and series candidates with incomplete type metadata");
assert.ok(catalogGeneral.includes("Math.max(0, score - 0.16)"), "Catalogo General must tolerate small year metadata mismatches");
const publishedUrls = await read("../src/services/published-media-urls.ts");
assert.ok(publishedUrls.includes("m3u8|mp4|mpd"), "Public media URL extraction must recognize DASH manifests");
const streamFormat = await read("../src/domain/stream-format.ts");
assert.ok(streamFormat.indexOf("const fromUrl") < streamFormat.indexOf("const explicit"), "A concrete media URL suffix must override stale embed MIME types");
assert.match(streamFormat, /Embed hosts frequently return generic or stale MIME types/);


console.log("StreamBox regression guard: OK");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [router, providers, player, openMedia, config, nativePlayer, extensions, cards, home, side, app] = await Promise.all([
  read("../src/screens/ContentRouter.tsx"),
  read("../src/services/catalog-service.ts"),
  read("../src/screens/PlayerScreen.tsx"),
  read("../src/services/open-media-provider.ts"),
  read("../roku-config.ts"),
  read("../src/components/player-screen.tsx"),
  read("../src/screens/ExtensionsScreen.tsx"),
  read("../src/components/PosterCard.tsx"),
  read("../src/screens/HomeScreen.tsx"),
  read("../src/components/SideMenu.tsx"),
  read("../src/components/cloudstream-app.tsx"),
]);

assert.match(router, /import \{ Show \} from "@roku-sdk\/solid"/);
assert.match(router, /<Show when=\{props\.route\.item\.playbackStatus \?\? "none"\} keyed>/);
assert.match(router, /<DetailScreen[\s\S]*item=\{\(props\.route as Extract<Route, \{ name: "detail" \}>\)\.item\}/);
assert.match(router, /clippingRect=\{\[0, 0, 1530, 988\]\}/);
assert.match(openMedia, /id: "prueba-google-mp4"/);
assert.match(openMedia, /test-videos\.co\.uk\/vids\/bigbuckbunny\/mp4\/h264\/720/);
assert.match(openMedia, /test-streams\.mux\.dev\/x36xhzz\/x36xhzz\.m3u8/);
assert.doesNotMatch(openMedia, /gtv-videos-bucket/);
assert.match(providers, /registry\.register\(new InvidiousProvider\(\)\)/);
assert.match(providers, /registry\.register\(new DailymotionProvider\(\)\)/);
assert.match(player, /state === "playing"/);
assert.match(player, /setStalled\(true\)/);
assert.match(player, /Start the watchdog as soon as the player screen mounts/);
assert.match(player, /must not keep postponing the timeout forever/);
assert.match(player, /VOLVER A LA PELÍCULA/);
assert.match(config, /build_version: 195/);
assert.doesNotMatch(nativePlayer, /videoRef\.focus\?\.\(\)/);
assert.match(nativePlayer, /const \[control, setControl\] = createSignal/);
assert.ok(nativePlayer.indexOf("content={") >= 0 && nativePlayer.indexOf("content={") < nativePlayer.indexOf("control={control()}"), "Video content must be assigned before playback control");
assert.match(nativePlayer, /setControl\("play"\)/);
assert.doesNotMatch(nativePlayer, /videoRef\.play\(\)/);
assert.match(nativePlayer, /onPlayStartInfo=/);
assert.match(nativePlayer, /onDownloadedSegment=/);
assert.match(nativePlayer, /<KeyHandler keys=\{\["up", "down", "left", "right", "OK", "back"\]\} gainFocus/);
assert.match(nativePlayer, /enableUI=\{false\}/);
assert.match(nativePlayer, /videoRef\.pause\(\)/);
assert.match(nativePlayer, /videoRef\.resume\(\)/);
assert.match(nativePlayer, /videoRef\.seekTo\(target\)/);
assert.match(nativePlayer, /onAvailableAudioTracks=/);
assert.match(nativePlayer, /onAvailableSubtitleTracks=/);
assert.match(nativePlayer, /EN PAUSA/);
assert.match(nativePlayer, /Calidad de vídeo/);
assert.match(nativePlayer, /props\.onExit\?\./);
assert.match(extensions, /const PAGE_SIZE = 3/);
assert.match(extensions, /Validando índice Roku/);
assert.match(extensions, /importAndroidCloudStreamRepository/);
assert.match(extensions, /MÁS EXTENSIONES/);\nassert.match(extensions, /ANDROID_PAGE_SIZE/);\nassert.match(extensions, /visibleAndroidPlugins/);\nassert.match(extensions, /ANALIZAR \\.CS3/);
assert.doesNotMatch(extensions, /catch \{\s*const leaf/);
assert.match(cards, /props\.focused\(\)/);
assert.match(cards, /0xB58CFFFF/);
assert.match(home, /VER DETALLES/);
assert.match(home, /0xFF927AFF/);
assert.match(side, /CINE A TU MANERA/);
assert.match(side, /0x8050D8FF/);
assert.match(app, /0x100D18FF/);

console.log("StreamBox regression guard: OK");

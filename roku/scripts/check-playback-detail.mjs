import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [router, providers, player, openMedia, config, nativePlayer, extensions, cards, home] = await Promise.all([
  read("../src/screens/ContentRouter.tsx"),
  read("../src/services/catalog-service.ts"),
  read("../src/screens/PlayerScreen.tsx"),
  read("../src/services/open-media-provider.ts"),
  read("../roku-config.ts"),
  read("../src/components/player-screen.tsx"),
  read("../src/screens/ExtensionsScreen.tsx"),
  read("../src/components/PosterCard.tsx"),
  read("../src/screens/HomeScreen.tsx"),
]);

assert.match(router, /import \{ Show \} from "@roku-sdk\/solid"/);
assert.match(router, /<Show when=\{props\.route\.item\.playbackStatus \?\? "none"\} keyed>/);
assert.match(router, /<DetailScreen[\s\S]*item=\{\(props\.route as Extract<Route, \{ name: "detail" \}>\)\.item\}/);
assert.match(router, /clippingRect=\{\[0, 0, 1530, 988\]\}/);
assert.match(openMedia, /id: "prueba-google-mp4"/);
assert.match(openMedia, /storage\.googleapis\.com\/gtv-videos-bucket\/sample\/ForBiggerEscapes\.mp4/);
assert.match(providers, /registry\.register\(new InvidiousProvider\(\)\)/);
assert.match(providers, /registry\.register\(new DailymotionProvider\(\)\)/);
assert.match(player, /state === "playing"/);
assert.match(player, /setStalled\(true\)/);
assert.match(player, /Start the watchdog as soon as the player screen mounts/);
assert.match(player, /must not keep postponing the timeout forever/);
assert.match(player, /VOLVER A LA PELÍCULA/);
assert.match(config, /build_version: 191/);
assert.match(nativePlayer, /videoRef\.focus\(\)/);
assert.match(nativePlayer, /videoRef\.play\(\)/);
assert.match(nativePlayer, /onPlayStartInfo=/);
assert.match(nativePlayer, /onDownloadedSegment=/);
assert.match(nativePlayer, /<KeyHandler keys=\{\["back"\]\} gainFocus/);
assert.match(nativePlayer, /props\.onExit\?\./);
assert.match(extensions, /const PAGE_SIZE = 3/);
assert.match(extensions, /Validando índice Roku/);
assert.match(extensions, /importAndroidCloudStreamRepository/);
assert.match(extensions, /MÁS EXTENSIONES/);
assert.doesNotMatch(extensions, /catch \{\s*const leaf/);
assert.match(cards, /props\.focused\(\)/);
assert.match(home, /VER DETALLES/);

console.log("StreamBox regression guard: OK");

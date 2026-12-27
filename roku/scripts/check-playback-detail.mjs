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
assert.match(openMedia, /test-videos\.co\.uk\/vids\/bigbuckbunny\/mp4\/h264\/720/);
assert.match(openMedia, /test-streams\.mux\.dev\/x36xhzz\/x36xhzz\.m3u8/);
assert.match(providers, /registry\.register\(new InvidiousProvider\(\)\)/);
assert.match(providers, /registry\.register\(new DailymotionProvider\(\)\)/);
assert.match(player, /savedPosition >= 0 && savedPosition <= 12 \* 60 \* 60/);
assert.match(player, /VOLVER A LA PELÍCULA/);
assert.match(config, /build_version: 196/);
assert.match(nativePlayer, /useFocusable/);\nassert.match(nativePlayer, /<KeyHandler/);\nassert.match(nativePlayer, /keys=\{\["back"\]\}/);\nassert.match(nativePlayer, /requestExit/);
assert.match(nativePlayer, /focusRef\(node\)/);
assert.match(nativePlayer, /focusable=\{true\}/);
assert.match(player, /focusId=\{props\.initialFocusId\}/);
assert.match(nativePlayer, /enableUI=\{true\}/);
assert.match(nativePlayer, /enableTrickPlay=\{true\}/);
assert.match(nativePlayer, /MAX_VOD_SECONDS/);
assert.match(nativePlayer, /value > MAX_VOD_SECONDS/);
assert.match(nativePlayer, /content=\{/);
assert.match(nativePlayer, /control=\{control\(\)\}/);
assert.ok(nativePlayer.indexOf("content={") < nativePlayer.indexOf("control={control()}"), "Video content must be assigned before playback control");
assert.doesNotMatch(nativePlayer, /KeyHandler|175 horas|REPRODUCIENDO/);
assert.match(extensions, /const ANDROID_PAGE_SIZE = 3/);\nassert.match(extensions, /PORT NATIVO LISTO/);
assert.match(extensions, /visibleAndroidPlugins/);
assert.match(extensions, /ANALIZAR \.CS3/);
assert.match(extensions, /importAndroidCloudStreamRepository/);
assert.match(cards, /props\.focused\(\)/);
assert.match(home, /VER DETALLES/);
assert.match(side, /CINE A TU MANERA/);
assert.match(app, /0x08090DFF/);

console.log("StreamBox regression guard: OK");

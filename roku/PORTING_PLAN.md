# CloudStream Roku port — migration plan

This directory is a separate Roku implementation. The Android app remains untouched.

## Source baseline

- Upstream baseline: CloudStream v4.9.1
- Android source version: `4.9.1` (see `gradle/libs.versions.toml`)
- Target device reported by the project owner: JVC LT-55KB765, Roku OS 16.0, hardware ID LD94X
- Roku target: RSG 2.0 / SceneGraph, with a remote-first interaction model

## Compatibility findings

The existing Android application is not an APK that can be converted into a Roku channel. Its application shell and key features depend on Android-specific APIs:

| CloudStream area | Android implementation found | Roku replacement required |
|---|---|---|
| App shell | Android Activity, Fragments, ViewBinding | SceneGraph scene + RSG 2.0 TypeScript anchor nodes |
| Home/catalog UI | Android Views, RecyclerView, BottomSheet and Material widgets | TV layout, poster rows/grid, explicit remote focus |
| Playback | Android Media3 / ExoPlayer and Android UI | Roku Video node and Roku-supported stream formats |
| Extensions | Android DEX/class loading, `.cs3` / ZIP plugin handling | A new, sandbox-safe provider interface; Android binaries cannot run |
| Preferences | Android storage and preference APIs | Roku registry / supported persistent storage |
| Networking | Android/Kotlin libraries and platform integrations | Roku-supported TypeScript networking and parsing |

## Porting sequence

1. Establish a clean RSG 2.0 channel shell and verify build/sideload.
2. Reconstruct the CloudStream information architecture and visual hierarchy from the original screens; do not silently replace it with an unrelated UI.
3. Port catalog/domain models and networking behind platform-neutral interfaces where practical.
4. Implement remote navigation and focus restoration for every screen.
5. Implement playback using Roku's native video pipeline; validate codecs, containers, subtitles and HLS/DASH behavior on the target device.
6. Replace Android extension loading with an explicit Roku-compatible provider contract. Do not attempt to execute Android DEX or load arbitrary Android plugins.
7. Add persistence, watch progress, search, settings and error states.
8. Test on the reported Roku model and document limitations.

## Important boundaries

- This is a port, not an APK conversion.
- Android UI, Media3, Android class loaders, and Android plugin binaries are not portable to Roku.
- Only use media sources the user is authorized to access. This port does not bundle third-party streams or bypass provider access controls.
- CloudStream's existing GPL-3.0 license and notices must be preserved when distributing a derivative. Mark changes and provide corresponding source as required by the license.
- The RSG 2.0 SDK is in beta; its current official workflow is sideloading, not ordinary Roku Store publishing.

## Current status

The branch contains the initial port plan and a minimal RSG 2.0 anchor-node shell. It is not yet a feature-complete CloudStream port and must be built and tested locally before installation.

# CloudStream Roku

Experimental Roku implementation for the CloudStream v4.9.1 codebase.

This project lives separately from the Android Gradle app. It targets Roku SceneGraph through the RSG 2.0 TypeScript SDK; it is not an Android APK and cannot reuse Android UI classes or Android extension binaries.

## Prerequisites

- Roku OS 16.0 or later with developer mode enabled
- Node.js 24+
- pnpm 11
- Access to the public npm registry

Official setup guide: https://developer.roku.com/dev/docs/rsg-sdk-standing-docs-getting-started-first-app

## Current state

The first commit establishes the migration boundary and a minimal TypeScript anchor component. The generated Roku toolchain configuration and device build/test must be completed with the official `rk create` scaffold before treating this as installable.

## Planned runtime split

- SceneGraph / RSG 2.0: screens, focus, remote input and native playback nodes
- TypeScript domain layer: catalog models, navigation state, provider interface and app services
- Roku-native playback: no ExoPlayer dependency
- Roku-safe provider adapters: no Android DEX/classloader plugin support

See [PORTING_PLAN.md](./PORTING_PLAN.md) for the compatibility inventory and implementation sequence.

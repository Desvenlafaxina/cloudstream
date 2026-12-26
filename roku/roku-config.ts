import type { RokuConfig } from "@roku-sdk/rsg-ts/roku-config";

const config: RokuConfig = {
  app: {
    entryPoint: "src/index.ts",
    manifestEntries: {
      title: "CloudStream",
      major_version: 0,
      minor_version: 1,
      build_version: 0
    }
  },
  staticAssetsDir: "./pkg"
};

export default config;

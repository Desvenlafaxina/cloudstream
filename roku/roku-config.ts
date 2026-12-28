import type { RokuConfig } from "@roku-sdk/rsg-ts/roku-config";

const config: RokuConfig = {
  app: {
    entryPoint: "src/index.ts",
    manifestEntries: {
      title: "StreamBox",
      ui_resolutions: "fhd",
      rsg_version: "2.0",
      major_version: 0,
      minor_version: 1,
      build_version: 230
    }
  }
};

export default config;

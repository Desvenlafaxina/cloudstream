import type { RokuConfig } from "@roku-sdk/rsg-ts/roku-config";

const config: RokuConfig = {
  app: {
    entryPoint: "src/index.ts",
    manifestEntries: {
      title: "CloudStream",
      major_version: 0,
      minor_version: 1,
      build_version: 0,
      ui_resolutions: " FHD",
      splash_screen_fhd: "pkg:/images/splash_fhd.png",
      splash_color: "#101014",
      mm_icon_focus_fhd: "pkg:/images/icon_focus_hd.png",
      mm_icon_side_fhd: "pkg:/images/icon_side_hd.png"
    }
  },
  staticAssetsDir: "./pkg"
};

export default config;

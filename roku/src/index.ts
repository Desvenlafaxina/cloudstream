import { enableExceptionTagging, main, registerAnchorNode } from "@roku-sdk/rsg-ts";

import CloudStreamApp from "./components/cloudstream-app";

main(() => {
  enableExceptionTagging();
  console.log("CloudStream Roku: registering main SceneGraph anchor");
  registerAnchorNode(CloudStreamApp);
});

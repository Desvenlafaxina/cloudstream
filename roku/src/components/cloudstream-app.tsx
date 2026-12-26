import {
  defineAnchorNode,
  type AnchorNodeImplementation,
} from "@roku-sdk/rsg-ts";

const CloudStreamAppDescriptor = {
  componentName: "CloudStreamApp",
  extends: "Group" as const,
  inputFields: {},
  outputFields: {},
};

const CloudStreamApp: AnchorNodeImplementation<
  typeof CloudStreamAppDescriptor
> = () => {
  // This is only the bootstrapping surface. The original CloudStream
  // screen hierarchy is to be ported in later steps, not approximated here.
  return (
    <group>
      <rectangle
        color="0x101014FF"
        width={1920}
        height={1080}
      />
      <label
        color="0xFFFFFFFF"
        translation={[120, 100]}
        text="CloudStream"
        width={900}
        height={90}
      />
      <label
        color="0xB8B8C2FF"
        translation={[120, 205]}
        text="Roku port foundation — interface migration in progress"
        width={1500}
        height={60}
      />
    </group>
  );
};

export default defineAnchorNode(
  CloudStreamAppDescriptor,
  CloudStreamApp,
);

import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group>
    <rectangle width={props.width} height={props.height} color="0x111827FF" effect={<effect borderRadius={18} />} />
    <poster
      shaderCompatible
      uri={props.item?.posterUrl ?? ""}
      width={props.width - 8}
      height={props.height - 8}
      translation={[4, 4]}
      loadDisplayMode="scaleToFill"
      effect={<effect borderRadius={15} />}
      visible={!!props.item?.posterUrl}
    />
    <rectangle
      width={props.width - 8}
      height={props.height * 0.44}
      translation={[4, props.height * 0.56]}
      color="0x080D18EF"
      effect={<effect borderRadius={[0, 0, 15, 15]} />}
    />
    <label
      translation={[17, props.height * 0.68]}
      width={props.width - 34}
      height={62}
      color="0xFFFFFFFF"
      font="font:MediumBoldSystemFont"
      text={props.item?.title ?? "Cargando"}
    />
    <label
      translation={[17, props.height * 0.90]}
      width={props.width - 34}
      height={26}
      color="0xB9C6D8FF"
      text={props.item?.subtitle ?? ""}
    />
    <rectangle
      width={props.width}
      height={props.height}
      color="0x00000000"
      effect={<effect borderRadius={18} borderWidth={props.focused() ? 4 : 1} borderColor={props.focused() ? "0x58C7DFFF" : "0xFFFFFF26"} />}
    />
  </group>
);
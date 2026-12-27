import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group>
    <rectangle width={props.width} height={props.height} color="0x21182CFF" effect={<effect borderRadius={15} />} />
    <poster
      shaderCompatible
      uri={props.item?.posterUrl ?? ""}
      width={props.width - 8}
      height={props.height - 8}
      translation={[4, 4]}
      loadDisplayMode="scaleToFill"
      effect={<effect borderRadius={13} />}
      visible={!!props.item?.posterUrl}
    />
    <rectangle
      width={props.width - 8}
      height={props.height * 0.38}
      translation={[4, props.height * 0.62]}
      color="0x130D1AF2"
      effect={<effect borderRadius={[0, 0, 13, 13]} />}
    />
    <label
      translation={[16, props.height * 0.70]}
      width={props.width - 32}
      height={58}
      color="0xFFFFFFFF"
      font="font:MediumBoldSystemFont"
      text={props.item?.title ?? "Cargando"}
    />
    <label
      translation={[16, props.height * 0.91]}
      width={props.width - 32}
      height={28}
      color="0xD3C6DEFF"
      text={props.item?.subtitle ?? ""}
    />
    <rectangle
      width={props.width}
      height={props.height}
      color="0x00000000"
      effect={<effect borderRadius={15} borderWidth={props.focused() ? 5 : 0} borderColor="0xB58CFFFF" />}
    />
  </group>
);

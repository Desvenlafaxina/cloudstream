import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group>
    <rectangle width={props.width} height={props.height} color="0x171B26FF" />
    <poster
      uri={props.item?.posterUrl ?? ""}
      width={props.width - 8}
      height={props.height - 8}
      translation={[4, 4]}
      loadDisplayMode="scaleToFill"
      visible={!!props.item?.posterUrl}
    />
    <rectangle
      width={props.width - 8}
      height={props.height * 0.38}
      translation={[4, props.height * 0.62]}
      color="0x0B0E17EF"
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
      color="0xC0C7D8FF"
      text={props.item?.subtitle ?? ""}
    />
    <rectangle width={props.width} height={5} color="0xB8A7FFFF" visible={props.focused()} />
    <rectangle translation={[0, props.height - 5]} width={props.width} height={5} color="0xB8A7FFFF" visible={props.focused()} />
    <rectangle width={5} height={props.height} color="0xB8A7FFFF" visible={props.focused()} />
    <rectangle translation={[props.width - 5, 0]} width={5} height={props.height} color="0xB8A7FFFF" visible={props.focused()} />
  </group>
);

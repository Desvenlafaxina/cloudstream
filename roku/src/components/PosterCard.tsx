import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group>
    <rectangle
      width={props.width}
      height={props.height}
      color="0x202431FF"
    />
    <rectangle
      width={props.width - 12}
      height={props.height - 12}
      translation={[6, 6]}
      color={props.item?.accent ?? "0x303548FF"}
    />
    <rectangle
      width={props.width - 12}
      height={props.height * 0.34}
      translation={[6, props.height * 0.66]}
      color="0x11131CEB"
    />
    <label
      translation={[22, props.height * 0.73]}
      width={props.width - 44}
      height={76}
      color="0xFFFFFFFF"
      font="font:LargeBoldSystemFont"
      text={props.item?.title ?? "Cargando"}
    />
    <label
      translation={[22, props.height * 0.91]}
      width={props.width - 44}
      height={32}
      color="0xD0D2DEFF"
      text={props.item?.subtitle ?? ""}
    />
    <rectangle
      translation={[-5, -5]}
      width={props.width + 10}
      height={props.height + 10}
      color="0xB8A7FFFF"
      visible={props.focused()}
      />
  </group>
);

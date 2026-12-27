import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group>
    <rectangle width={props.width} height={props.height} color="0x202431FF" />
    <label translation={[8, 8]} width={props.width - 16} height={28} color="0xFFFFFFFF" text={props.item?.rowTitle ?? ""} />
    <rectangle width={props.width - 12} height={props.height - 12} translation={[6, 6]} color={props.item?.accent ?? "0x303548FF"} />
    <poster
      uri={props.item?.posterUrl ?? ""}
      width={props.width - 12}
      height={props.height - 12}
      translation={[6, 6]}
      loadDisplayMode="scaleToFit"
      visible={!!props.item?.posterUrl}
    />
    <rectangle width={props.width - 12} height={props.height * 0.34} translation={[6, props.height * 0.66]} color="0x11131CEB" />
    <label translation={[22, props.height * 0.73]} width={props.width - 44} height={76} color="0xFFFFFFFF" font="font:LargeBoldSystemFont" text={props.item?.title ?? "Cargando"} />
    <label translation={[22, props.height * 0.91]} width={props.width - 44} height={32} color="0xD0D2DEFF" text={props.item?.subtitle ?? ""} />
    <rectangle width={props.width} height={7} color="0xB8A7FFFF" visible={props.focused()} />
    <rectangle translation={[0, props.height - 7]} width={props.width} height={7} color="0xB8A7FFFF" visible={props.focused()} />
    <rectangle width={7} height={props.height} color="0xB8A7FFFF" visible={props.focused()} />
    <rectangle translation={[props.width - 7, 0]} width={7} height={props.height} color="0xB8A7FFFF" visible={props.focused()} />
  </group>
);

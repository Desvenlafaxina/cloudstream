import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group>
    <rectangle width={props.width} height={props.height} color="0x17272AFF" effect={<effect borderRadius={14} />} />
    <poster
      shaderCompatible
      uri={props.item?.posterUrl ?? ""}
      width={props.width - 6}
      height={props.height - 6}
      translation={[3, 3]}
      loadDisplayMode="scaleToFill"
      effect={<effect borderRadius={12} />}
      visible={!!props.item?.posterUrl}
    />
    <rectangle
      width={props.width - 6}
      height={props.height * 0.42}
      translation={[3, props.height * 0.58]}
      color="0x10191FEF"
      effect={<effect borderRadius={[0, 0, 12, 12]} />}
    />
    <rectangle translation={[14, 14]} width={74} height={27} color="0x151B2CE8" effect={<effect borderRadius={8} />} />
    <label
      translation={[22, 19]}
      width={60}
      height={20}
      color="0xB9F2D2FF"
      font="font:SmallBoldSystemFont"
      text={props.item?.type === "anime" ? "ANIME" : props.item?.type === "movie" ? "FILM" : props.item?.type === "series" ? "SERIE" : "PLAY"}
    />
    <label
      translation={[15, props.height * 0.70]}
      width={props.width - 30}
      height={58}
      color="0xFFFFFFFF"
      font="font:MediumBoldSystemFont"
      text={props.item?.title ?? "Cargando"}
    />
    <label
      translation={[15, props.height * 0.90]}
      width={props.width - 30}
      height={24}
      color="0xB7C5D8FF"
      text={props.item?.subtitle ?? ""}
    />
    <rectangle
      width={props.width}
      height={props.height}
      color="0x00000000"
      effect={<effect borderRadius={14} borderWidth={props.focused() ? 4 : 1} borderColor={props.focused() ? "0xB9F2D2FF" : "0xFFFFFF24"} />}
    />
    {props.focused() ? <rectangle translation={[0, props.height - 5]} width={props.width} height={5} color="0xB9F2D2FF" effect={<effect borderRadius={2} />} /> : null}
  </group>
);

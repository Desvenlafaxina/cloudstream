import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group>
    <rectangle width={props.width} height={props.height} color="0x171719FF" effect={<effect borderRadius={12} />} />
    <poster
      shaderCompatible
      uri={props.item?.posterUrl ?? ""}
      width={props.width - 4}
      height={props.height - 4}
      translation={[2, 2]}
      loadDisplayMode="scaleToFill"
      effect={<effect borderRadius={10} />}
      visible={!!props.item?.posterUrl}
    />
    {!props.item?.posterUrl ? (
      <group translation={[18, props.height * 0.34]}>
        <label text="STREAMBOX" color="0x77777FFF" width={props.width - 36} height={28} font="font:SmallBoldSystemFont" />
        <label translation={[0, 34]} text={props.item?.title ?? "Cargando"} color="0xFFFFFFFF" width={props.width - 36} height={64} font="font:MediumBoldSystemFont" />
      </group>
    ) : null}
    <rectangle
      translation={[2, props.height * 0.59]}
      width={props.width - 4}
      height={props.height * 0.40}
      color="0x08080BEF"
      effect={<effect borderRadius={[0, 0, 10, 10]} />}
    />
    <rectangle translation={[16, 16]} width={props.item?.providerId === "lamovie" ? 104 : 84} height={28}
      color={props.item?.providerId === "lamovie" ? "0x8D1520F2" : "0x111116E8"} effect={<effect borderRadius={7} />} />
    <label
      translation={[23, 21]}
      width={props.item?.providerId === "lamovie" ? 90 : 72}
      height={20}
      color="0xFFFFFFFF"
      font="font:SmallBoldSystemFont"
      text={props.item?.providerId === "lamovie" ? "LAMOVIE" : props.item?.type === "anime" ? "ANIME" : props.item?.type === "movie" ? "PELÍCULA" : props.item?.type === "series" ? "SERIE" : "PLAY"}
    />
    <label
      translation={[16, props.height * 0.70]}
      width={props.width - 32}
      height={54}
      color="0xFFFFFFFF"
      font="font:MediumBoldSystemFont"
      text={props.item?.title ?? "Cargando"}
    />
    <label
      translation={[16, props.height * 0.88]}
      width={props.width - 32}
      height={24}
      color="0xD0D0D5FF"
      font="font:SmallSystemFont"
      text={props.item?.subtitle ?? ""}
    />
    <rectangle
      width={props.width}
      height={props.height}
      color="0x00000000"
      effect={<effect borderRadius={12} borderWidth={props.focused() ? 4 : 1} borderColor={props.focused() ? "0xFFFFFFFF" : "0xFFFFFF22"} />}
    />
    {props.focused() ? (
      <>
        <rectangle translation={[0, props.height - 7]} width={props.width} height={7} color="0xE50914FF" effect={<effect borderRadius={3} />} />
        <rectangle translation={[props.width - 14, 0]} width={14} height={props.height} color="0xE50914AA" />
      </>
    ) : null}
  </group>
);

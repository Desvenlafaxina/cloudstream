import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

/** Red-accent poster treatment adapted from the UI prototype.
 * Keeps the existing Roku catalog model and focus-grid contract unchanged.
 */
export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group scaleRotateCenter={[props.width / 2, props.height / 2]} scale={props.focused() ? [1.045, 1.045] : [1, 1]}>
    <rectangle width={props.width} height={props.height} color="0x102A23FF" effect={<effect borderRadius={20} />} />
    <poster
      shaderCompatible
      uri={props.item?.posterUrl ?? ""}
      width={props.width - 4}
      height={props.height - 4}
      translation={[2, 2]}
      loadDisplayMode="scaleToZoom"
      effect={<effect borderRadius={18} />}
      visible={!!props.item?.posterUrl}
    />
    <rectangle
      width={props.width - 4}
      height={props.height * 0.43}
      translation={[2, props.height * 0.57]}
      color="0x071A18E8"
      effect={<effect borderRadius={[0, 0, 18, 18]} />}
    />
    <label
      translation={[18, props.height - 94]}
      width={props.width - 36}
      height={22}
      color="0x64D6A8FF"
      font="font:SmallestBoldSystemFont"
      text={(props.item?.subtitle ?? "").toUpperCase()}
    />
    <label
      translation={[18, props.height - 68]}
      width={props.width - 36}
      height={58}
      color="0xFFFFFFFF"
      font="font:SmallBoldSystemFont"
      text={props.item?.title ?? "Cargando"}
    />
    {props.item?.rank ? (
      <label translation={[props.width - 58, 10]} width={42} height={38} color="0xFFFFFFFF" font="font:LargeBoldSystemFont" text={String(props.item.rank).padStart(2, "0")} />
    ) : null}
    <rectangle
      width={props.width}
      height={props.height}
      color="0x00000000"
      effect={<effect borderRadius={20} borderWidth={props.focused() ? 5 : 1} borderColor={props.focused() ? "0xE50914FF" : "0xFFFFFF24"} />}
    />
  </group>
);

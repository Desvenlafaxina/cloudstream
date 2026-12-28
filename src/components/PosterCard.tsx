import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => (
  <group scaleRotateCenter={[props.width / 2, props.height / 2]} scale={props.focused() ? [1.06, 1.06] : [1, 1]}>
    <rectangle width={props.width} height={props.height} color="0x1F1F1FFF" effect={<effect borderRadius={20} />} />
    <poster shaderCompatible uri={props.item?.posterUrl ?? ""} width={props.width} height={props.height}
      loadDisplayMode="scaleToZoom" effect={<effect borderRadius={20} />} visible={!!props.item?.posterUrl} />
    <poster uri="pkg:/images/card_fade.png" width={props.width} height={props.height} />
    <label translation={[20, props.height - 100]} width={props.width - 40} height={24} color="0xE50914FF" font="font:SmallestBoldSystemFont"
      text={(props.item?.subtitle ?? "").toUpperCase()} />
    <label translation={[20, props.height - 72]} width={props.width - 40} height={62} wrap={true} maxLines={2} color="0xFFFFFFFF"
      font="font:SmallBoldSystemFont" text={props.item?.title ?? "Cargando"} />
    <rectangle width={props.width} height={props.height} color="0x00000000"
      effect={<effect borderRadius={20} borderWidth={props.focused() ? 5 : 0} borderColor="0xE50914FF" />} />
  </group>
);

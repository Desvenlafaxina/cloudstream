import type { Component } from "@roku-sdk/solid";
import type { CellRenderProps } from "@roku-sdk/flex-grid";
import type { DemoTitle } from "../domain/demo-catalog";

export const PosterCard: Component<CellRenderProps<DemoTitle>> = (props) => {
  const focused = () => props.focused();
  return (
    <group scaleRotateCenter={[props.width / 2, props.height / 2]} scale={focused() ? [1.07, 1.07] : [1, 1]}>
      <rectangle width={props.width} height={props.height} color="0x10241CFF"
        effect={<effect borderRadius={24} borderWidth={1} borderColor="0x315B48FF" />} />
      <poster
        shaderCompatible
        uri={props.item?.posterUrl ?? ""}
        width={props.width - 4}
        height={props.height - 4}
        translation={[2, 2]}
        loadDisplayMode="scaleToZoom"
        effect={<effect borderRadius={20} />}
        visible={!!props.item?.posterUrl}
      />
      {!props.item?.posterUrl ? (
        <group translation={[18, props.height * 0.34]}>
          <rectangle width={props.width - 36} height={props.height * 0.28}
            color="0x203B31FF" effect={<effect borderRadius={14} />} />
          <label translation={[12, 24]} width={props.width - 60} height={48}
            text="STREAMBOX" color="0x75D9A8FF" font="font:MediumBoldSystemFont"
            horizAlign="center" />
        </group>
      ) : null}
      <rectangle
        width={props.width - 4}
        height={props.height * 0.48}
        translation={[2, props.height * 0.52]}
        color="0x050D0BEF"
        effect={<effect borderRadius={[0, 0, 20, 20]} />}
      />
      <label
        translation={[18, props.height - 102]}
        width={props.width - 36}
        height={22}
        color="0x79DDB0FF"
        font="font:SmallestBoldSystemFont"
        text={(props.item?.subtitle ?? "").toUpperCase()}
      />
      <label
        translation={[18, props.height - 76]}
        width={props.width - 36}
        height={58}
        color="0xFFFFFFFF"
        font="font:SmallBoldSystemFont"
        text={props.item?.title ?? "Cargando"}
      />
      {props.item?.rank ? (
        <group translation={[12, 12]}>
          <rectangle width={42} height={42} color="0x07130FFF"
            effect={<effect borderRadius={12} borderWidth={1} borderColor="0x6CDCA7FF" />} />
          <label translation={[0, 7]} width={42} height={28} color="0xA2F2C7FF"
            font="font:MediumBoldSystemFont" text={String(props.item.rank).padStart(2, "0")}
            horizAlign="center" />
        </group>
      ) : null}
      {focused() ? (
        <group translation={[props.width - 82, 14]}>
          <rectangle width={68} height={30} color="0x247B5AFF"
            effect={<effect borderRadius={10} borderWidth={1} borderColor="0xA2F2C7FF" />} />
          <label translation={[0, 5]} width={68} height={20} text="VER"
            color="0xFFFFFFFF" font="font:SmallBoldSystemFont" horizAlign="center" />
        </group>
      ) : null}
      <rectangle
        width={props.width}
        height={props.height}
        color="0x00000000"
        effect={<effect borderRadius={24} borderWidth={focused() ? 5 : 1}
          borderColor={focused() ? "0x79E8B3FF" : "0xFFFFFF26"} />}
      />
    </group>
  );
};

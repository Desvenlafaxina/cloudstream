import { FocusBoundary, useFocusable, onPress } from "@roku-sdk/navigation";

export type AppSection = "Inicio" | "Buscar" | "Mi biblioteca" | "Extensiones" | "Ajustes";
const sections: AppSection[] = ["Inicio", "Buscar", "Mi biblioteca", "Extensiones", "Ajustes"];
const icons = ["⌂", "⌕", "▣", "✦", "⚙"];

function SideMenuItem(props: {
  label: AppSection;
  selected: boolean;
  focusId: object;
  onSelect: () => void;
}) {
  const { ref, isFocused } = useFocusable({
    focusId: props.focusId,
    onKey: { OK: onPress(() => props.onSelect()) },
  });
  const active = () => props.selected || isFocused();
  return (
    <group ref={ref}>
      <rectangle width={224} height={76} color={active() ? "0x203A3AFF" : "0x111B25FF"} effect={<effect borderRadius={18} />} />
      {props.selected ? <rectangle translation={[0, 12]} width={5} height={52} color="0x8FE4C1FF" effect={<effect borderRadius={2} />} /> : null}
      <label translation={[22, 19]} width={36} height={38} color={active() ? "0x9BE8C8FF" : "0x8FA3A7FF"} text={icons[sections.indexOf(props.label)]} font="font:LargeBoldSystemFont" />
      <label
        translation={[72, 22]}
        width={138}
        height={32}
        color={active() ? "0xF5F7F2FF" : "0xB4C0BEFF"}
        font={active() ? "font:MediumBoldSystemFont" : "font:MediumSystemFont"}
        text={props.label}
      />
    </group>
  );
}

export function SideMenu(props: {
  regionId: object;
  itemIds: object[];
  active: AppSection;
  onSelect: (section: AppSection) => void;
}) {
  return (
    <group>
      <rectangle width={280} height={1080} color="0x0D171FFF" />
      <rectangle translation={[278, 0]} width={2} height={1080} color="0x263A3EFF" />
      <rectangle translation={[34, 46]} width={58} height={58} color="0x8FE4C1FF" effect={<effect borderRadius={18} />} />
      <label translation={[51, 55]} text="S" color="0x10251FFF" width={30} height={40} font="font:LargeBoldSystemFont" />
      <label translation={[34, 126]} text="STREAMBOX" color="0xF5F7F2FF" width={220} height={34} font="font:LargeBoldSystemFont" />
      <label translation={[36, 160]} text="CINE · SERIES · ANIME" color="0x829B9AFF" width={220} height={24} font="font:SmallBoldSystemFont" />
      <rectangle translation={[34, 202]} width={212} height={2} color="0x263A3EFF" />
      <FocusBoundary
        focusId={props.regionId}
        navigation="vertical"
        initialFocus={props.itemIds[0]}
        rememberLastFocus={true}
      >
        <group translation={[28, 238]}>
          {sections.map((section, index) => (
            <group translation={[0, index * 92, 0]}>
              <SideMenuItem
                label={section}
                selected={props.active === section}
                focusId={props.itemIds[index]}
                onSelect={() => props.onSelect(section)}
              />
            </group>
          ))}
        </group>
      </FocusBoundary>
      <rectangle translation={[34, 970]} width={212} height={2} color="0x263A3EFF" />
      <label translation={[36, 990]} text="ROKU EDITION" color="0x829B9AFF" width={200} height={24} font="font:SmallBoldSystemFont" />
    </group>
  );
}

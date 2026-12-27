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
      <rectangle width={190} height={62} color={active() ? "0x253C43FF" : "0x111B25FF"} effect={<effect borderRadius={18} />} />
      {props.selected ? <rectangle translation={[16, 56]} width={158} height={4} color="0xA7E8C5FF" effect={<effect borderRadius={2} />} /> : null}
      <label translation={[17, 14]} width={32} height={34} color={active() ? "0xB9F2D2FF" : "0x93A6A8FF"} text={icons[sections.indexOf(props.label)]} />
      <label
        translation={[55, 17]}
        width={126}
        height={30}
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
      <rectangle width={1792} height={94} color="0x101A22FF" effect={<effect borderRadius={24} />} />
      <rectangle translation={[0, 92]} width={1792} height={2} color="0x263A3EFF" />
      <rectangle translation={[26, 20]} width={52} height={52} color="0xA7E8C5FF" effect={<effect borderRadius={17} />} />
      <label translation={[40, 27]} text="S" color="0x14251FFF" width={28} height={36} font="font:LargeBoldSystemFont" />
      <label translation={[94, 22]} text="STREAMBOX" color="0xF5F7F2FF" width={260} height={34} font="font:LargeBoldSystemFont" />
      <label translation={[96, 54]} text="CINE A TU MANERA · DESCUBRE ALGO BUENO" color="0x8FA7A4FF" width={270} height={22} font="font:SmallBoldSystemFont" />
      <FocusBoundary
        focusId={props.regionId}
        navigation="horizontal"
        initialFocus={props.itemIds[0]}
        rememberLastFocus={true}
      >
        <group translation={[540, 16]}>
          {sections.map((section, index) => (
            <group translation={[index * 202, 0]}>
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
      <label translation={[1580, 31]} text="ROKU EDITION" color="0x8FA7A4FF" width={170} height={28} font="font:SmallBoldSystemFont" />
    </group>
  );
}
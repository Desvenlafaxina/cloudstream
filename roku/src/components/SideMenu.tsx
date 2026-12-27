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
      <rectangle width={278} height={72} color={active() ? "0x172B3AFF" : "0x00000000"} effect={<effect borderRadius={14} />} />
      <rectangle width={4} height={46} translation={[0, 13]} color={props.selected ? "0x58C7DFFF" : "0x00000000"} effect={<effect borderRadius={2} />} />
      <label translation={[22, 18]} width={38} height={34} color={active() ? "0x70D8EFFF" : "0x91A0B5FF"} text={icons[sections.indexOf(props.label)]} />
      <label
        translation={[76, 20]}
        width={180}
        height={34}
        color={active() ? "0xFFFFFFFF" : "0xAAB5C5FF"}
        font={active() ? "font:MediumBoldSystemFont" : "font:MediumSystemFont"}
        text={props.label}
      />
      {props.selected ? <label translation={[250, 20]} text="›" color="0x70D8EFFF" width={20} height={30} /> : null}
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
    <group translation={[64, 108]}>
      <rectangle translation={[-22, -28]} width={316} height={900} color="0x0C1421FF" effect={<effect borderRadius={24} />} />
      <rectangle translation={[-22, 850]} width={316} height={2} color="0x263448FF" />
      <rectangle translation={[0, 0]} width={48} height={48} color="0x58C7DFFF" effect={<effect borderRadius={14} />} />
      <label translation={[12, 7]} text="S" color="0x07111EFF" width={30} height={34} font="font:LargeBoldSystemFont" />
      <label translation={[62, 0]} text="STREAMBOX" color="0xF4F7FCFF" width={220} height={38} font="font:LargeBoldSystemFont" />
      <label translation={[64, 39]} text="TU CINE, A TU MANERA" color="0x8293AAFF" width={210} height={24} />
      <rectangle translation={[0, 72]} width={278} height={2} color="0x263448FF" />
      <label translation={[2, 94]} text="EXPLORAR" color="0x71839CFF" width={260} height={26} font="font:SmallBoldSystemFont" />
      <FocusBoundary
        focusId={props.regionId}
        navigation="vertical"
        initialFocus={props.itemIds[0]}
        rememberLastFocus={true}
      >
        {sections.map((section, index) => (
          <group translation={[0, 132 + index * 82]}>
            <SideMenuItem
              label={section}
              selected={props.active === section}
              focusId={props.itemIds[index]}
              onSelect={() => props.onSelect(section)}
            />
          </group>
        ))}
      </FocusBoundary>
      <rectangle translation={[0, 590]} width={278} height={2} color="0x263448FF" />
      <label translation={[2, 616]} text="STREAMBOX PARA ROKU" color="0x91A0B5FF" width={270} height={26} font="font:SmallBoldSystemFont" />
      <label translation={[2, 650]} text="Un solo lugar para tus catálogos y fuentes." color="0x71839CFF" width={270} height={58} />
      <rectangle translation={[0, 728]} width={278} height={4} color="0x58C7DFFF" effect={<effect borderRadius={2} />} />
    </group>
  );
}
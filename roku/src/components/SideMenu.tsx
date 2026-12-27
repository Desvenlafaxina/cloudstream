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
      <rectangle width={278} height={76} color={active() ? "0x392447FF" : "0x21182CFF"} effect={<effect borderRadius={16} />} />
      <rectangle width={5} height={76} color={props.selected ? "0xFF927AFF" : "0x00000000"} effect={<effect borderRadius={2} />} />
      <rectangle translation={[16, 15]} width={46} height={46} color={active() ? "0x8050D8FF" : "0x352541FF"} effect={<effect borderRadius={13} />} />
      <label translation={[30, 22]} width={28} height={30} color={active() ? "0xFFFFFFFF" : "0xD2C4E2FF"} text={icons[sections.indexOf(props.label)]} />
      <label
        translation={[82, 22]}
        width={176}
        height={34}
        color={active() ? "0xFFFFFFFF" : "0xC8BCD5FF"}
        font={active() ? "font:MediumBoldSystemFont" : "font:MediumSystemFont"}
        text={props.label}
      />
      {props.selected ? (
        <label translation={[248, 23]} text="›" color="0xFFB19EFF" width={20} height={30} />
      ) : null}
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
    <group translation={[72, 142]}>
      <rectangle translation={[-22, -24]} width={320} height={850} color="0x1A1423FF" effect={<effect borderRadius={26} />} />
      <rectangle translation={[-18, -20]} width={306} height={830} color="0x00000000" effect={<effect borderRadius={26} borderWidth={2} borderColor="0x493255FF" />} />
      <rectangle translation={[0, -4]} width={52} height={52} color="0x8050D8FF" effect={<effect borderRadius={15} />} />
      <label translation={[12, 6]} text="S" color="0xFFFFFFFF" width={30} height={34} font="font:LargeBoldSystemFont" />
      <label translation={[68, 0]} text="STREAMBOX" color="0xFFFFFFFF" width={220} height={38} font="font:LargeBoldSystemFont" />
      <label translation={[69, 42]} text="CINE A TU MANERA" color="0xB69FC9FF" width={210} height={26} />
      <rectangle translation={[0, 82]} width={278} height={2} color="0x493255FF" />
      <label translation={[2, 104]} text="MENÚ PRINCIPAL" color="0xA78CBFFF" width={260} height={28} font="font:SmallBoldSystemFont" />
      <FocusBoundary
        focusId={props.regionId}
        navigation="vertical"
        initialFocus={props.itemIds[0]}
        rememberLastFocus={true}
      >
        {sections.map((section, index) => (
          <group translation={[0, 146 + index * 88]}>
            <SideMenuItem
              label={section}
              selected={props.active === section}
              focusId={props.itemIds[index]}
              onSelect={() => props.onSelect(section)}
            />
          </group>
        ))}
      </FocusBoundary>
      <rectangle translation={[0, 610]} width={278} height={2} color="0x493255FF" />
      <label translation={[2, 632]} text="STREAMBOX  ·  ROKU" color="0xD4C3E1FF" width={260} height={28} font="font:SmallBoldSystemFont" />
      <label translation={[2, 670]} text="Tu catálogo, en una sola pantalla" color="0xA78CBFFF" width={270} height={48} />
      <rectangle translation={[0, 738]} width={278} height={5} color="0xFF927AFF" effect={<effect borderRadius={3} />} />
    </group>
  );
}

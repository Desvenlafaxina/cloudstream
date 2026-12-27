import { FocusBoundary, useFocusable, onPress } from "@roku-sdk/navigation";

export type AppSection = "Inicio" | "Buscar" | "Mi biblioteca" | "Extensiones" | "Ajustes";
const sections: AppSection[] = ["Inicio", "Buscar", "Mi biblioteca", "Extensiones", "Ajustes"];
const icons = ["⌂", "⌕", "▣", "✦", "⚙"];

function SideMenuItem(props: { label: AppSection; selected: boolean; focusId: object; onSelect: () => void }) {
  const { ref, isFocused } = useFocusable({
    focusId: props.focusId,
    onKey: { OK: onPress(() => props.onSelect()) },
  });
  const active = () => props.selected || isFocused();
  return (
    <group ref={ref}>
      <rectangle width={220} height={70} color={active() ? "0x292124FF" : "0x101012FF"} effect={<effect borderRadius={12} />} />
      {active() ? <rectangle width={5} height={44} translation={[0, 13]} color="0xE50914FF" effect={<effect borderRadius={2} />} /> : null}
      <label translation={[20, 16]} width={38} height={38} color={active() ? "0xFFFFFFFF" : "0x96969DFF"} text={icons[sections.indexOf(props.label)]} font="font:LargeBoldSystemFont" />
      <label translation={[70, 21]} width={138} height={30} color={active() ? "0xFFFFFFFF" : "0xB5B5BCFF"} font={active() ? "font:MediumBoldSystemFont" : "font:MediumSystemFont"} text={props.label} />
    </group>
  );
}

export function SideMenu(props: { regionId: object; itemIds: object[]; active: AppSection; onSelect: (section: AppSection) => void }) {
  return (
    <group>
      <rectangle width={250} height={1080} color="0x09090BFF" />
      <rectangle translation={[248, 0]} width={2} height={1080} color="0x26262BFF" />
      <rectangle translation={[28, 42]} width={54} height={54} color="0xE50914FF" effect={<effect borderRadius={12} />} />
      <label translation={[43, 47]} text="S" color="0xFFFFFFFF" width={28} height={42} font="font:LargeBoldSystemFont" />
      <label translation={[28, 110]} text="STREAMBOX" color="0xFFFFFFFF" width={210} height={34} font="font:LargeBoldSystemFont" />
      <label translation={[30, 145]} text="CINE  ·  SERIES  ·  ANIME" color="0x77777FFF" width={210} height={22} font="font:SmallBoldSystemFont" />
      <rectangle translation={[28, 190]} width={194} height={2} color="0x26262BFF" />
      <label translation={[30, 216]} text="MENÚ PRINCIPAL" color="0x77777FFF" width={200} height={22} font="font:SmallBoldSystemFont" />
      <FocusBoundary focusId={props.regionId} navigation="vertical" initialFocus={props.itemIds[0]} rememberLastFocus={true}>
        <group translation={[16, 254]}>
          {sections.map((section, index) => (
            <group translation={[0, index * 82]}>
              <SideMenuItem label={section} selected={props.active === section} focusId={props.itemIds[index]} onSelect={() => props.onSelect(section)} />
            </group>
          ))}
        </group>
      </FocusBoundary>
      <rectangle translation={[28, 970]} width={194} height={2} color="0x26262BFF" />
      <label translation={[30, 992]} text="ROKU EDITION" color="0x77777FFF" width={190} height={22} font="font:SmallBoldSystemFont" />
    </group>
  );
}

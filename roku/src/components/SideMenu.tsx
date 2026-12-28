import { FocusBoundary, useFocusable, useFocusActions, onPress } from "@roku-sdk/navigation";

export type AppSection = "Inicio" | "Catálogo General" | "Buscar" | "Mi biblioteca" | "Extensiones" | "Ajustes";
const sections: AppSection[] = ["Inicio", "Catálogo General", "Buscar", "Mi biblioteca", "Extensiones", "Ajustes"];
const icons = ["⌂", "▶", "⌕", "▣", "✦", "⚙"];

function SideMenuItem(props: { icon: string; label: AppSection; selected: boolean; open: boolean; focusId: object; onSelect: () => void }) {
  const { ref, isFocused } = useFocusable({ focusId: props.focusId, onKey: { OK: onPress(() => props.onSelect()) } });
  return (
    <group ref={ref}>
      <rectangle width={props.open ? 285 : 74} height={70} color={isFocused() ? "0xB50914FF" : props.selected ? "0x4A101AFF" : "0x00000000"}
        effect={<effect borderRadius={20} borderWidth={isFocused() ? 5 : 0} borderColor="0xFFFFFFFF" />} />
      <label translation={[19, 15]} width={36} height={40} text={props.icon} color={props.selected || isFocused() ? "0xFFFFFFFF" : "0xD4D4D4FF"} font="font:LargeBoldSystemFont" />
      <label translation={[76, 20]} width={200} height={32} text={props.label} visible={props.open} color="0xFFFFFFFF" font="font:MediumBoldSystemFont" />
    </group>
  );
}

export function SideMenu(props: { regionId: object; itemIds: object[]; active: AppSection; onSelect: (section: AppSection) => void }) {
  const { focusedId } = useFocusActions();
  const open = () => props.itemIds.includes(focusedId() as object);
  return (
    <group>
      <rectangle width={open() ? 317 : 106} height={1080} color="0x090609F5" />
      <rectangle translation={[open() ? 316 : 105, 0]} width={2} height={1080} color="0x4A252CFF" />
      <rectangle translation={[29, 40]} width={48} height={48} color="0xE50914FF" effect={<effect borderRadius={12} />} />
      <label translation={[29, 46]} width={48} height={36} horizAlign="center" text="S" color="0xFFFFFFFF" font="font:MediumBoldSystemFont" />
      <label translation={[92, 46]} width={210} height={36} text="STREAMBOX" visible={open()} color="0xFFFFFFFF" font="font:MediumBoldSystemFont" />
      <FocusBoundary focusId={props.regionId} navigation="vertical" initialFocus={props.itemIds[0]} rememberLastFocus={true}>
        <group translation={[16, 130]}>
          {sections.map((section, index) => (
            <group translation={[0, index * 84]}>
              <SideMenuItem icon={icons[index]} label={section} selected={props.active === section} open={open()} focusId={props.itemIds[index]} onSelect={() => props.onSelect(section)} />
            </group>
          ))}
        </group>
      </FocusBoundary>
      <rectangle translation={[18, 970]} width={open() ? 280 : 70} height={2} color="0xFFFFFF1A" />
      <label translation={[24, 990]} text="ROKU EDITION" visible={open()} color="0x92929AFF" width={240} height={24} font="font:SmallBoldSystemFont" />
    </group>
  );
}

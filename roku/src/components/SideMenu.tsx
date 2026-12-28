import { FocusBoundary, useFocusable, onPress } from "@roku-sdk/navigation";
import { HOME_GLYPH, SEARCH_GLYPH, GENERAL_APP_GLYPH, OPTIONS_GLYPH, LIVE_TV_GLYPH } from "@roku-sdk/components/glyphs";

export type AppSection = "Inicio" | "Catálogo General" | "Buscar" | "Mi lista" | "Seguir viendo" | "Extensiones" | "Ajustes";

const sections: Array<{ label: AppSection; glyph: string; hint: string }> = [
  { label: "Inicio", glyph: HOME_GLYPH, hint: "Descubre" },
  { label: "Catálogo General", glyph: GENERAL_APP_GLYPH, hint: "Películas y series" },
  { label: "Buscar", glyph: SEARCH_GLYPH, hint: "Encuentra un título" },
  { label: "Mi lista", glyph: "★", hint: "Tus favoritos" },
  { label: "Seguir viendo", glyph: "◷", hint: "Retoma tu reproducción" },
  { label: "Extensiones", glyph: LIVE_TV_GLYPH, hint: "Proveedores" },
  { label: "Ajustes", glyph: OPTIONS_GLYPH, hint: "Preferencias" },
];

function SideMenuItem(props: {
  glyph: string;
  label: AppSection;
  selected: boolean;
  focusId: object;
  expanded: boolean;
  onSelect: () => void;
}) {
  const { ref, isFocused } = useFocusable({
    focusId: props.focusId,
    onKey: { OK: onPress(() => props.onSelect()) },
  });
  const active = () => props.selected || isFocused();
  const width = () => props.expanded ? 276 : 68;

  return (
    <group ref={ref}>
      <rectangle
        width={width()}
        height={68}
        color={isFocused() ? "0x174A3BFF" : props.selected ? "0x10352CFF" : "0x00000000"}
        effect={<effect borderRadius={16} borderWidth={isFocused() ? 3 : props.selected ? 1 : 0} borderColor={isFocused() ? "0x7BE6B9FF" : "0x367B62FF"} />}
      />
      <rectangle translation={[11, 11]} width={46} height={46}
        color={active() ? "0x247B5AFF" : "0x172B27FF"}
        effect={<effect borderRadius={12} />} />
      <label translation={[11, 16]} width={46} height={34} text={props.glyph}
        color={active() ? "0xFFFFFFFF" : "0xAFC5BCFF"}
        horizAlign="center" font="font:LargeBoldSystemFont" />
      {props.expanded ? (
        <label translation={[70, 19]} width={194} height={30} text={props.label}
          color={active() ? "0xFFFFFFFF" : "0xD4DFD9FF"}
          font="font:MediumBoldSystemFont" />
      ) : null}
      {props.selected ? (
        <rectangle translation={[0, 14]} width={4} height={40} color="0x69E0A8FF" effect={<effect borderRadius={2} />} />
      ) : null}
    </group>
  );
}

function SideMenuToggle(props: { focusId: object; expanded: boolean; onToggle: () => void }) {
  const { ref, isFocused } = useFocusable({
    focusId: props.focusId,
    onKey: { OK: onPress(props.onToggle) },
  });
  return (
    <group ref={ref}>
      <rectangle width={props.expanded ? 276 : 68} height={56}
        color={isFocused() ? "0x174A3BFF" : "0x10231CFF"}
        effect={<effect borderRadius={14} borderWidth={isFocused() ? 3 : 1} borderColor={isFocused() ? "0x7BE6B9FF" : "0x315B48FF"} />} />
      <label translation={[12, 12]} width={44} height={32} text={props.expanded ? "‹" : "›"}
        color="0x9DECC0FF" font="font:LargeBoldSystemFont" horizAlign="center" />
      {props.expanded ? <label translation={[72, 15]} width={180} height={28} text="CONTRAER MENÚ"
        color="0xD4DFD9FF" font="font:SmallBoldSystemFont" /> : null}
    </group>
  );
}

export function SideMenu(props: {
  regionId: object;
  itemIds: object[];
  active: AppSection;
  expanded: boolean;
  onSelect: (section: AppSection) => void;
  onToggle: () => void;
}) {
  const width = () => props.expanded ? 310 : 96;
  return (
    <group>
      <rectangle width={width()} height={1080} color="0x080F0DFF" />
      <rectangle translation={[width() - 2, 0]} width={2} height={1080} color="0x203B32FF" />
      <rectangle translation={[props.expanded ? 26 : 20, 34]} width={54} height={54} color="0x62D99EFF" effect={<effect borderRadius={15} />} />
      <label translation={[props.expanded ? 26 : 20, 43]} width={54} height={38} text="S" color="0x07130FFF"
        horizAlign="center" font="font:LargeBoldSystemFont" />
      {props.expanded ? (
        <>
          <label translation={[94, 39]} width={190} height={30} text="STREAMBOX"
            color="0xFFFFFFFF" font="font:MediumBoldSystemFont" />
          <label translation={[95, 68]} width={190} height={22} text="TU CINE EN CASA"
            color="0x75A891FF" font="font:SmallBoldSystemFont" />
        </>
      ) : null}
      <rectangle translation={[props.expanded ? 24 : 14, 112]} width={props.expanded ? 258 : 68} height={2} color="0x203B32FF" />
      {props.expanded ? <label translation={[28, 132]} width={250} height={24} text="MENÚ PRINCIPAL"
        color="0x78978AFF" font="font:SmallBoldSystemFont" /> : null}
      <FocusBoundary focusId={props.regionId} navigation="vertical"
        initialFocus={props.itemIds[0]} rememberLastFocus={true}>
        <group translation={[props.expanded ? 16 : 14, 174]}>
          {sections.map((section, index) => (
            <group translation={[0, index * 76]}>
              <SideMenuItem
                glyph={section.glyph}
                label={section.label}
                selected={props.active === section.label}
                focusId={props.itemIds[index]}
                expanded={props.expanded}
                onSelect={() => props.onSelect(section.label)}
              />
            </group>
          ))}
          <group translation={[0, 7 * 76 + 18]}>
            <SideMenuToggle focusId={props.itemIds[7]} expanded={props.expanded} onToggle={props.onToggle} />
          </group>
        </group>
      </FocusBoundary>
      <rectangle translation={[props.expanded ? 24 : 14, 970]} width={props.expanded ? 258 : 68} height={2} color="0x203B32FF" />
      {props.expanded ? <label translation={[28, 992]} text="ROKU EDITION  ·  OS 16"
        color="0x78978AFF" width={250} height={24} font="font:SmallBoldSystemFont" /> : null}
    </group>
  );
}

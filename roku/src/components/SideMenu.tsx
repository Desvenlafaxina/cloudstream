import { FocusBoundary, useFocusable, onPress } from "@roku-sdk/navigation";

export type AppSection = "Inicio" | "Buscar" | "Mi biblioteca" | "Extensiones" | "Ajustes";
const sections: AppSection[] = ["Inicio", "Buscar", "Mi biblioteca", "Extensiones", "Ajustes"];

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
      <rectangle width={270} height={66} color={active() ? "0x292D42FF" : "0x111722FF"} effect={<effect borderRadius={16} />} />
      <rectangle width={5} height={66} color={props.selected ? "0xA995FFFF" : "0x00000000"} />
      <rectangle translation={[18, 13]} width={40} height={40} color={active() ? "0x5544A8FF" : "0x252B39FF"} effect={<effect borderRadius={12} />} />
      <label translation={[32, 20]} width={24} height={28} color="0xFFFFFFFF" text={["⌂","⌕","▤","＋","⚙"][sections.indexOf(props.label)]} />
      <label
        translation={[74, 17]}
        width={180}
        height={34}
        color={active() ? "0xFFFFFFFF" : "0xB9C1D2FF"}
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
    <group translation={[72, 142]}>
      <label text="STREAMBOX" color="0xFFFFFFFF" width={290} height={52} font="font:LargeBoldSystemFont" />
      <label translation={[2, 48]} text="TU CENTRO DE CONTENIDO" color="0x8F9BB2FF" width={280} height={30} />
      <rectangle translation={[0, 91]} width={270} height={2} color="0x30384AFF" />
      <FocusBoundary
        focusId={props.regionId}
        navigation="vertical"
        initialFocus={props.itemIds[0]}
        rememberLastFocus={true}
      >
        {sections.map((section, index) => (
          <group translation={[0, 122 + index * 78]}>
            <SideMenuItem
              label={section}
              selected={props.active === section}
              focusId={props.itemIds[index]}
              onSelect={() => props.onSelect(section)}
            />
          </group>
        ))}
      </FocusBoundary>
      <rectangle translation={[0, 650]} width={270} height={2} color="0x30384AFF" />
      <label translation={[2, 672]} text="Navega con tu control Roku" color="0x77839AFF" width={270} height={54} />
    </group>
  );
}

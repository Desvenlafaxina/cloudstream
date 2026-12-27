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

  return (
    <group ref={ref}>
      <rectangle
        width={260}
        height={62}
        color={isFocused() ? "0x6047AFFF" : props.selected ? "0x303140FF" : "0x171922FF"}
      />
      <rectangle
        width={5}
        height={62}
        color={props.selected ? "0xB8A7FFFF" : "0x00000000"}
      />
      <label
        translation={[22, 16]}
        width={220}
        height={34}
        color={isFocused() ? "0xFFFFFFFF" : "0xD1D2DCFF"}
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
    <group translation={[96, 190]}>
      <label text="CLOUDSTREAM" color="0xFFFFFFFF" width={270} height={48} font="font:LargeBoldSystemFont" />
      <label translation={[0, 52]} text="ROKU EDITION" color="0x9296A8FF" width={270} height={30} />
      <FocusBoundary
        focusId={props.regionId}
        navigation="vertical"
        initialFocus={props.itemIds[0]}
        rememberLastFocus={true}
      >
        {sections.map((section, index) => (
          <group translation={[0, 118 + index * 78]}>
            <SideMenuItem
              label={section}
              selected={props.active === section}
              focusId={props.itemIds[index]}
              onSelect={() => props.onSelect(section)}
            />
          </group>
        ))}
      </FocusBoundary>
      <label translation={[0, 650]} text="Navega con el control remoto" color="0x777D90FF" width={270} height={54} />
    </group>
  );
}

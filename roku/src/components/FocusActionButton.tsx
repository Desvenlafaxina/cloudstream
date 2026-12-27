import { useFocusable, onPress } from "@roku-sdk/navigation";

export interface FocusActionButtonProps {
  label: string;
  onSelect: () => void;
  focusId?: object;
  width?: number;
}

export function FocusActionButton(props: FocusActionButtonProps) {
  const { ref, isFocused } = useFocusable({
    focusId: props.focusId,
    onKey: { OK: onPress(() => props.onSelect()) },
  });

  return (
    <group ref={ref}>
      <rectangle
        width={props.width ?? 460}
        height={72}
        color={isFocused() ? "0x254B42FF" : "0x111D2CFF"}
        effect={<effect borderRadius={16} borderWidth={isFocused() ? 3 : 1} borderColor={isFocused() ? "0xB9F2D2FF" : "0x3B5550FF"} />}
      />
      <rectangle
        translation={[0, 66]}
        width={props.width ?? 460}
        height={6}
        color={isFocused() ? "0xA7E8C5FF" : "0x00000000"}
        effect={<effect borderRadius={3} />}
      />
      <label
        translation={[22, 20]}
        width={(props.width ?? 460) - 44}
        height={38}
        color={isFocused() ? "0xFFFFFFFF" : "0xDCE7F4FF"}
        text={props.label}
      />
    </group>
  );
}

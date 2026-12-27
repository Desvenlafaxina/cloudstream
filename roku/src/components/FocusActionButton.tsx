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
        color={isFocused() ? "0x17465CFF" : "0x111D2CFF"}
        effect={<effect borderRadius={16} borderWidth={isFocused() ? 3 : 1} borderColor={isFocused() ? "0x65D9F2FF" : "0x304257FF"} />}
      />
      <rectangle
        translation={[0, 66]}
        width={props.width ?? 460}
        height={6}
        color={isFocused() ? "0x58C7DFFF" : "0x00000000"}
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

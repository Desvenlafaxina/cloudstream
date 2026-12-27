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
        height={68}
        color={isFocused() ? "0x8050D8FF" : "0x30203DFF"}
        effect={<effect borderRadius={16} />}
      />
      <rectangle
        translation={[0, 62]}
        width={props.width ?? 460}
        height={6}
        color={isFocused() ? "0xFF927AFF" : "0x00000000"}
        effect={<effect borderRadius={3} />}
      />
      <label
        translation={[22, 18]}
        width={(props.width ?? 460) - 44}
        height={38}
        color="0xFFFFFFFF"
        text={props.label}
      />
    </group>
  );
}

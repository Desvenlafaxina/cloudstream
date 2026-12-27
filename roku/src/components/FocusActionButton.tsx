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
        color={isFocused() ? "0x16445AFF" : "0x142033FF"}
        effect={<effect borderRadius={16} />}
      />
      <rectangle
        translation={[0, 62]}
        width={props.width ?? 460}
        height={6}
        color={isFocused() ? "0x58C7DFFF" : "0x00000000"}
        effect={<effect borderRadius={3} />}
      />
      <label
        translation={[22, 18]}
        width={(props.width ?? 460) - 44}
        height={38}
        color={isFocused() ? "0xFFFFFFFF" : "0xDCE7F4FF"}
        text={props.label}
      />
    </group>
  );
}

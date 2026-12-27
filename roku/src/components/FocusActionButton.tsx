import { useFocusable, onPress } from "@roku-sdk/navigation";

export interface FocusActionButtonProps {
  label: string;
  onSelect: () => void;
  focusId?: object;
  width?: number;
  compact?: boolean;
}

export function FocusActionButton(props: FocusActionButtonProps) {
  const { ref, isFocused } = useFocusable({
    focusId: props.focusId,
    onKey: { OK: onPress(() => props.onSelect()) },
  });

  const height = props.compact ? 48 : 72;
  const labelY = props.compact ? 12 : 20;
  return (
    <group ref={ref}>
      <rectangle
        width={props.width ?? 460}
        height={height}
        color={isFocused() ? "0x254B42FF" : "0x111D2CFF"}
        effect={<effect borderRadius={16} borderWidth={isFocused() ? 3 : 1} borderColor={isFocused() ? "0xB9F2D2FF" : "0x3B5550FF"} />}
      />
      <rectangle
        translation={[0, height - 5]}
        width={props.width ?? 460}
        height={5}
        color={isFocused() ? "0xA7E8C5FF" : "0x00000000"}
        effect={<effect borderRadius={3} />}
      />
      <label
        translation={[props.compact ? 10 : 22, labelY]}
        width={(props.width ?? 460) - (props.compact ? 20 : 44)}
        height={props.compact ? 28 : 38}
        color={isFocused() ? "0xFFFFFFFF" : "0xDCE7F4FF"}
        text={props.label}
      />
    </group>
  );
}

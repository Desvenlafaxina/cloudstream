import { useFocusable } from "@roku-sdk/navigation";
import { onPress } from "@roku-sdk/navigation";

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
        color={isFocused() ? "0x6047AFFF" : "0x252631FF"}
        />
      <rectangle
        translation={[0, 64]}
        width={props.width ?? 460}
        height={4}
        color={isFocused() ? "0xB8A7FFFF" : "0x00000000"}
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

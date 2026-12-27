import type { DemoTitle } from "../domain/demo-catalog";
import { FocusActionButton } from "../components/FocusActionButton";
import { PlayerScreen as NativePlayerScreen } from "../components/player-screen";

export function PlayerScreen(props: { item: DemoTitle; onReturn: () => void; initialFocusId: object }) {
  const source = props.item.playbackSources?.[0];
  if (!source) {
    return (
      <group>
        <label text="Fuente no disponible" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
        <label translation={[0, 92]} text="Este contenido no tiene un enlace de reproducción autorizado." color="0xD0D0D8FF" width={1300} height={80} />
        <group translation={[0, 220]}>
          <FocusActionButton label="Volver a la ficha" focusId={props.initialFocusId} onSelect={props.onReturn} />
        </group>
      </group>
    );
  }
  return <NativePlayerScreen source={source} title={props.item.title} onExit={props.onReturn} />;
}

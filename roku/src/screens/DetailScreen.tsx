import type { DemoTitle } from "../domain/demo-catalog";
import { FocusActionButton } from "../components/FocusActionButton";

export function DetailScreen(props: {
  item: DemoTitle;
  initialFocusId: object;
  onPlayRoute: () => void;
  onReturn: () => void;
}) {
  return (
    <group>
      <label text="Ficha de contenido" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <rectangle translation={[0, 104]} width={280} height={420} color={props.item.accent} />
      <label translation={[320, 112]} text={props.item.title} color="0xFFFFFFFF" width={950} height={68} font="font:LargeBoldSystemFont" />
      <label translation={[320, 188]} text={props.item.subtitle} color="0xB7BDCCFF" width={950} height={42} />
      <label translation={[320, 250]} text={props.item.overview} color="0xD5D8E2FF" width={950} height={150} />
      <group translation={[320, 440]}>
        <FocusActionButton label="Abrir pantalla de reproducción (prueba)" focusId={props.initialFocusId} onSelect={props.onPlayRoute} width={560} />
      </group>
      <group translation={[320, 526]}>
        <FocusActionButton label="Volver al catálogo" onSelect={props.onReturn} width={460} />
      </group>
      <label translation={[0, 650]} text="La reproducción no se modifica en esta etapa." color="0x858C9FFF" width={1200} height={44} />
    </group>
  );
}

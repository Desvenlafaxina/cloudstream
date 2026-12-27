import { FocusActionButton } from "../components/FocusActionButton";

export function LibraryScreen(props: { initialFocusId: object }) {
  return (
    <group>
      <label text="Mi biblioteca" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 80]} text="Favoritos e historial se conectarán al almacenamiento existente en una etapa posterior." color="0xAEB3C2FF" width={1300} height={68} />
      <group translation={[0, 190]}>
        <FocusActionButton label="Favoritos (datos de prueba)" focusId={props.initialFocusId} onSelect={() => undefined} />
      </group>
      <group translation={[0, 278]}>
        <FocusActionButton label="Historial (datos de prueba)" onSelect={() => undefined} />
      </group>
    </group>
  );
}

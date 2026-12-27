import { FocusActionButton } from "../components/FocusActionButton";

export function PlayerScreen(props: { onReturn: () => void }) {
  return (
    <group>
      <label text="Reproductor" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 92]} text="Pantalla de ruta de prueba. El reproductor nativo existente se conserva sin cambios para la etapa 2." color="0xB7BDCCFF" width={1300} height={80} />
      <group translation={[0, 220]}>
        <FocusActionButton label="Volver a la ficha" onSelect={props.onReturn} />
      </group>
    </group>
  );
}

import { FocusActionButton } from "../components/FocusActionButton";

export function ExtensionsScreen(props: { initialFocusId: object }) {
  return (
    <group>
      <label text="Extensiones" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 80]} text="La administración de proveedores no forma parte de la etapa de navegación." color="0xAEB3C2FF" width={1300} height={68} />
      <group translation={[0, 190]}>
        <FocusActionButton label="Proveedores Roku (próxima etapa)" focusId={props.initialFocusId} onSelect={() => undefined} />
      </group>
    </group>
  );
}

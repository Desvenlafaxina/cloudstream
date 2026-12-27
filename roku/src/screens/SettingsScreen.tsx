import { FocusActionButton } from "../components/FocusActionButton";

export function SettingsScreen(props: { initialFocusId: object }) {
  return (
    <group>
      <label text="Ajustes" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 80]} text="Interfaz: Español · Resolución de diseño: 1920 × 1080" color="0xAEB3C2FF" width={1300} height={60} />
      <group translation={[0, 190]}>
        <FocusActionButton label="Ajustes de prueba" focusId={props.initialFocusId} onSelect={() => undefined} />
      </group>
    </group>
  );
}

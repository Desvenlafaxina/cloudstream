import { FocusActionButton } from "../components/FocusActionButton";

export function SearchScreen(props: { initialFocusId: object }) {
  return (
    <group>
      <label text="Buscar" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 76]} text="Pantalla de prueba de navegación. El teclado y la búsqueda real se integrarán en la etapa 4." color="0xAEB3C2FF" width={1300} height={72} />
      <group translation={[0, 190]}>
        <FocusActionButton label="Películas" focusId={props.initialFocusId} onSelect={() => undefined} />
      </group>
      <group translation={[0, 278]}>
        <FocusActionButton label="Series" onSelect={() => undefined} />
      </group>
      <group translation={[0, 366]}>
        <FocusActionButton label="Anime" onSelect={() => undefined} />
      </group>
    </group>
  );
}

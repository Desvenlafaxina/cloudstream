import { FocusActionButton } from "../components/FocusActionButton";

export function LibraryScreen(props: { initialFocusId: object; onBack: () => void }) {
  return (
    <group>
      <label text="MI BIBLIOTECA" color="0xF4F7FCFF" width={800} height={58} font="font:LargeBoldSystemFont" />
      <group translation={[1040, 0]}>
        <FocusActionButton label="VOLVER AL INICIO" focusId={props.initialFocusId} onSelect={props.onBack} width={300} />
      </group>
      <label translation={[0, 58]} text="Tu espacio personal dentro de StreamBox." color="0xC4AEB2FF" width={1300} height={34} />
      <group translation={[0, 118]}>
        <rectangle width={1370} height={250} color="0x21171DFF" effect={<effect borderRadius={22} />} />
        <rectangle width={6} height={250} color="0xFF5364FF" effect={<effect borderRadius={3} />} />
        <label translation={[36, 28]} text="TUS FAVORITOS" color="0xFF5364FF" width={700} height={30} font="font:SmallBoldSystemFont" />
        <label translation={[36, 76]} text="Tu colección empieza aquí" color="0xF4F7FCFF" width={1000} height={54} font="font:LargeBoldSystemFont" />
        <label translation={[36, 144]} text="Todavía no hay un sistema de favoritos conectado. Cuando esté listo, podrás guardar títulos y encontrarlos aquí." color="0xC8B9BEFF" width={1240} height={62} />
      </group>
      <group translation={[0, 398]}>
        <rectangle width={670} height={190} color="0x241A20FF" effect={<effect borderRadius={18} />} />
        <label translation={[28, 24]} text="CONTINUAR VIENDO" color="0xFF5364FF" width={600} height={30} font="font:SmallBoldSystemFont" />
        <label translation={[28, 68]} text="Historial aún no disponible" color="0xF4F7FCFF" width={600} height={40} font="font:MediumBoldSystemFont" />
        <label translation={[28, 116]} text="Se activará junto con el guardado de progreso." color="0xC4AEB2FF" width={610} height={42} />
      </group>
      <group translation={[700, 398]}>
        <rectangle width={670} height={190} color="0x241A20FF" effect={<effect borderRadius={18} />} />
        <label translation={[28, 24]} text="LISTA PERSONAL" color="0xFF5364FF" width={600} height={30} font="font:SmallBoldSystemFont" />
        <label translation={[28, 68]} text="Tus títulos guardados" color="0xF4F7FCFF" width={600} height={40} font="font:MediumBoldSystemFont" />
        <label translation={[28, 116]} text="La biblioteca está preparada para esta función." color="0xC4AEB2FF" width={610} height={42} />
      </group>
    </group>
  );
}

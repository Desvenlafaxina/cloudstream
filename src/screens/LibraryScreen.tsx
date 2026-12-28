import { FocusActionButton } from "../components/FocusActionButton";

export function LibraryScreen(props: { initialFocusId: object; onBack: () => void }) {
  return (
    <group>
      <label text="MI BIBLIOTECA" color="0xFFFFFFFF" width={1000} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 56]} text="Tu espacio personal para volver a lo que te gusta." color="0x92929AFF" width={1200} height={30} />
      <group translation={[0, 112]}>
        <rectangle width={1450} height={260} color="0x18181EFF" effect={<effect borderRadius={16} />} />
        <rectangle width={8} height={260} color="0xE50914FF" />
        <label translation={[38, 34]} text="TU COLECCIÓN" color="0xFF737BFF" width={700} height={26} font="font:SmallBoldSystemFont" />
        <label translation={[38, 78]} text="Guarda tus favoritos en un solo lugar" color="0xFFFFFFFF" width={1100} height={54} font="font:LargeBoldSystemFont" />
        <label translation={[38, 148]} text="La sección visual está preparada. El guardado persistente de favoritos e historial todavía no está conectado, así que no mostraremos contenido inventado." color="0xB7B7BFFF" width={1290} height={62} />
      </group>
      <group translation={[0, 410]}>
        <rectangle width={700} height={230} color="0x141419FF" effect={<effect borderRadius={14} />} />
        <label translation={[28, 26]} text="♥  MI LISTA" color="0xFF737BFF" width={620} height={30} font="font:MediumBoldSystemFont" />
        <label translation={[28, 78]} text="Aún no hay favoritos guardados" color="0xFFFFFFFF" width={620} height={38} font="font:MediumBoldSystemFont" />
        <label translation={[28, 132]} text="Cuando se active la función, tus películas y series aparecerán aquí." color="0x92929AFF" width={620} height={54} />
      </group>
      <group translation={[730, 410]}>
        <rectangle width={700} height={230} color="0x141419FF" effect={<effect borderRadius={14} />} />
        <label translation={[28, 26]} text="▶  CONTINUAR VIENDO" color="0xFF737BFF" width={620} height={30} font="font:MediumBoldSystemFont" />
        <label translation={[28, 78]} text="Sin reproducciones recientes" color="0xFFFFFFFF" width={620} height={38} font="font:MediumBoldSystemFont" />
        <label translation={[28, 132]} text="El progreso se guarda durante la reproducción; la lista visual del historial aún está pendiente." color="0x92929AFF" width={620} height={54} />
      </group>
      <group translation={[1140, 850]}>
        <FocusActionButton label="VOLVER AL INICIO" focusId={props.initialFocusId} onSelect={props.onBack} width={270} compact={true} />
      </group>
    </group>
  );
}

export function LibraryScreen(_props: { initialFocusId: object }) {
  return (
    <group>
      <label text="MI BIBLIOTECA" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 58]} text="Tu colección personal, en un solo lugar." color="0xAEB8CBFF" width={1300} height={38} />
      <rectangle translation={[0, 132]} width={1320} height={2} color="0x343B4DFF" />
      <group translation={[0, 178]}>
        <rectangle width={1320} height={190} color="0x1B2130FF" />
        <label translation={[34, 30]} text="TODAVÍA NO HAY FAVORITOS" color="0xFFFFFFFF" width={1200} height={42} font="font:MediumBoldSystemFont" />
        <label translation={[34, 84]} text="Cuando la función de favoritos esté conectada, tus títulos guardados aparecerán aquí." color="0xAEB8CBFF" width={1200} height={54} />
      </group>
      <group translation={[0, 394]}>
        <rectangle width={1320} height={150} color="0x171D2AFF" />
        <label translation={[34, 24]} text="HISTORIAL DE REPRODUCCIÓN" color="0xDDE5F5FF" width={1200} height={36} font="font:MediumBoldSystemFont" />
        <label translation={[34, 72]} text="El historial se habilitará cuando la reproducción esté estable." color="0xAEB8CBFF" width={1200} height={42} />
      </group>
    </group>
  );
}

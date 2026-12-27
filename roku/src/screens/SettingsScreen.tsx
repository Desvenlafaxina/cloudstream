export function SettingsScreen(_props: { initialFocusId: object }) {
  return (
    <group>
      <label text="AJUSTES" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 58]} text="Información de la versión y compatibilidad del dispositivo." color="0xAEB8CBFF" width={1300} height={38} />
      <rectangle translation={[0, 132]} width={1320} height={2} color="0x343B4DFF" />
      <group translation={[0, 178]}>
        <rectangle width={1320} height={92} color="0x1B2130FF" />
        <label translation={[28, 18]} text="APLICACIÓN" color="0x8794ADFF" width={300} height={26} />
        <label translation={[28, 48]} text="StreamBox · Roku Edition" color="0xFFFFFFFF" width={1000} height={34} font="font:MediumBoldSystemFont" />
      </group>
      <group translation={[0, 288]}>
        <rectangle width={1320} height={92} color="0x171D2AFF" />
        <label translation={[28, 18]} text="INTERFAZ" color="0x8794ADFF" width={300} height={26} />
        <label translation={[28, 48]} text="Español · Diseño Full HD 1920 × 1080" color="0xFFFFFFFF" width={1000} height={34} />
      </group>
      <group translation={[0, 398]}>
        <rectangle width={1320} height={92} color="0x1B2130FF" />
        <label translation={[28, 18]} text="PLATAFORMA" color="0x8794ADFF" width={300} height={26} />
        <label translation={[28, 48]} text="Roku SceneGraph 2.0 · Roku OS 16 o posterior" color="0xFFFFFFFF" width={1000} height={34} />
      </group>
      <label translation={[0, 530]} text="Las opciones avanzadas estarán disponibles cuando se completen las funciones principales." color="0xAEB8CBFF" width={1300} height={56} />
    </group>
  );
}

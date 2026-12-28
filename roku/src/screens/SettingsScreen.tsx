import { FocusActionButton } from "../components/FocusActionButton";

export function SettingsScreen(props: { initialFocusId: object; onBack: () => void }) {
  const rows = [
    { title: "APLICACIÓN", value: "StreamBox · Roku Edition", detail: "Interfaz de catálogo y reproducción para Roku." },
    { title: "IDIOMA", value: "Español", detail: "Textos y navegación de la aplicación." },
    { title: "RESOLUCIÓN DE DISEÑO", value: "Full HD · 1920 × 1080", detail: "Distribución optimizada para televisores." },
    { title: "PLATAFORMA", value: "Roku SceneGraph 2.0", detail: "Compatibilidad objetivo: Roku OS 16 o posterior." },
    { title: "REPRODUCCIÓN", value: "Reproductor nativo Roku", detail: "Compatibilidad condicionada por formato y códecs del dispositivo." },
  ];
  return (
    <group>
      <label text="AJUSTES" color="0xF4F7FCFF" width={800} height={58} font="font:LargeBoldSystemFont" />
      <group translation={[1040, 0]}>
        <FocusActionButton label="VOLVER AL INICIO" focusId={props.initialFocusId} onSelect={props.onBack} width={300} />
      </group>
      <label translation={[0, 58]} text="Información de StreamBox y de la plataforma." color="0xA5A5ADFF" width={1300} height={34} />
      {rows.map((row, index) => (
        <group translation={[0, 118 + index * 112]}>
          <rectangle width={1370} height={96} color={index % 2 === 0 ? "0x102A23FF" : "0x142D25FF"} effect={<effect borderRadius={14} />} />
          <rectangle width={5} height={96} color="0x78DFAEFF" effect={<effect borderRadius={2} />} />
          <label translation={[28, 12]} text={row.title} color="0x78DFAEFF" width={360} height={26} font="font:SmallBoldSystemFont" />
          <label translation={[28, 42]} text={row.value} color="0xF4F7FCFF" width={480} height={34} font="font:MediumBoldSystemFont" />
          <label translation={[560, 34]} text={row.detail} color="0xA5A5ADFF" width={760} height={38} />
        </group>
      ))}
      <label translation={[0, 700]} text="Los controles de cuenta, subtítulos y preferencias avanzadas se añadirán cuando estén implementados." color="0xA5BDB4FF" width={1320} height={48} />
    </group>
  );
}

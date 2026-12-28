import { FocusActionButton } from "../components/FocusActionButton";

export function SettingsScreen(props: { initialFocusId: object; onBack: () => void }) {
  const rows = [
    { title: "APLICACIÓN", value: "StreamBox · Roku Edition", detail: "Interfaz de streaming para películas, series y anime." },
    { title: "IDIOMA", value: "Español", detail: "Idioma actual de la navegación y los mensajes." },
    { title: "DISEÑO", value: "Full HD · 1920 × 1080", detail: "Diseñado para televisores y navegación con control remoto." },
    { title: "PLATAFORMA", value: "Roku SceneGraph 2.0", detail: "Componentes nativos y navegación por foco." },
    { title: "REPRODUCTOR", value: "Video nativo de Roku", detail: "La reproducción depende de los formatos y códecs compatibles." },
  ];
  return (
    <group>
      <label text="AJUSTES" color="0xFFFFFFFF" width={900} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 56]} text="Preferencias e información de StreamBox." color="0x92929AFF" width={1200} height={30} />
      <group translation={[0, 112]}>
        <rectangle width={1450} height={122} color="0x18181EFF" effect={<effect borderRadius={14} />} />
        <rectangle width={7} height={122} color="0xE50914FF" />
        <label translation={[30, 22]} text="EXPERIENCIA STREAMBOX" color="0xFF737BFF" width={700} height={26} font="font:SmallBoldSystemFont" />
        <label translation={[30, 58]} text="Todo tu entretenimiento, con una interfaz unificada." color="0xFFFFFFFF" width={1300} height={38} font="font:MediumBoldSystemFont" />
      </group>
      {rows.map((row, index) => (
        <group translation={[0, 258 + index * 108]}>
          <rectangle width={1450} height={90} color={index % 2 === 0 ? "0x17171DFF" : "0x121216FF"} effect={<effect borderRadius={10} />} />
          <label translation={[26, 12]} text={row.title} color="0xFF737BFF" width={340} height={24} font="font:SmallBoldSystemFont" />
          <label translation={[26, 42]} text={row.value} color="0xFFFFFFFF" width={450} height={32} font="font:MediumBoldSystemFont" />
          <label translation={[510, 34]} text={row.detail} color="0xA5A5ADFF" width={900} height={36} />
        </group>
      ))}
      <group translation={[1140, 850]}>
        <FocusActionButton label="VOLVER AL INICIO" focusId={props.initialFocusId} onSelect={props.onBack} width={270} compact={true} />
      </group>
    </group>
  );
}

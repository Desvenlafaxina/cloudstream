import type { DemoTitle } from "../domain/demo-catalog";
import { FocusActionButton } from "../components/FocusActionButton";

export function DetailScreen(props: {
  item: DemoTitle;
  initialFocusId: object;
  onPlayRoute: () => void;
  onReturn: () => void;
}) {
  const canPlay = !!props.item.playbackSources?.length;
  return (
    <group>
      <label text="Ficha de contenido" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <rectangle translation={[0, 104]} width={280} height={420} color={props.item.accent} />
      <poster uri={props.item.posterUrl ?? ""} translation={[0, 104]} width={280} height={420} loadDisplayMode="scaleToFit" visible={!!props.item.posterUrl} />
      <label translation={[320, 112]} text={props.item.title} color="0xFFFFFFFF" width={950} height={68} font="font:LargeBoldSystemFont" />
      <label translation={[320, 188]} text={props.item.subtitle} color="0xB7BDCCFF" width={950} height={42} />
      <label translation={[320, 250]} text={props.item.overview ?? "Sin descripción disponible."} color="0xD5D8E2FF" width={950} height={150} />
      {canPlay ? (
        <group translation={[320, 440]}>
          <FocusActionButton label="Reproducir" focusId={props.initialFocusId} onSelect={props.onPlayRoute} width={560} />
        </group>
      ) : (
        <label translation={[320, 452]} text="Este título es información de catálogo; todavía no tiene una fuente de vídeo asociada." color="0xD5B98AFF" width={900} height={70} />
      )}
      <group translation={[320, 526]}>
        <FocusActionButton label="Volver al catálogo" onSelect={props.onReturn} width={460} />
      </group>
    </group>
  );
}

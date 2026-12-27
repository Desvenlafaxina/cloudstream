import type { DemoTitle } from "../domain/demo-catalog";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import { FocusActionButton } from "../components/FocusActionButton";

export function DetailScreen(props: {
  item: DemoTitle;
  initialFocusId: object;
  onPlayRoute: (sourceIndex: number) => void;
  onReturn: () => void;
}) {
  const playableSources = (props.item.playbackSources ?? [])
    .map((source, sourceIndex) => ({ source, sourceIndex }))
    .filter(({ source }) => validatePlaybackSource(source).length === 0);
  return (
    <group>
      <label text="Ficha de contenido" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <rectangle translation={[0, 104]} width={280} height={420} color={props.item.accent} />
      <poster uri={props.item.posterUrl ?? ""} translation={[0, 104]} width={280} height={420} loadDisplayMode="scaleToFit" visible={!!props.item.posterUrl} />
      <label translation={[320, 112]} text={props.item.title} color="0xFFFFFFFF" width={950} height={68} font="font:LargeBoldSystemFont" />
      <label translation={[320, 188]} text={props.item.subtitle} color="0xB7BDCCFF" width={950} height={42} />
      <label translation={[320, 250]} text={props.item.overview ?? "Sin descripción disponible."} color="0xD5D8E2FF" width={950} height={150} />
      {playableSources.length > 0 ? (
        <group translation={[320, 420]}>
          <label text={`Fuentes disponibles: ${playableSources.length} · elige una opción`} color="0x9ED8B0FF" width={950} height={42} />
          {playableSources.slice(0, 4).map(({ source, sourceIndex }, index) => (
            <group translation={[0, 48 + index * 76]}>
              <FocusActionButton label={source.label.slice(0, 68)} focusId={index === 0 ? props.initialFocusId : undefined} onSelect={() => props.onPlayRoute(sourceIndex)} width={900} />
            </group>
          ))}
        </group>
      ) : (
        <label translation={[320, 452]} text={props.item.playbackStatus === "loading" ? "Buscando fuentes en los proveedores instalados..." : (props.item.playbackSources?.length ? "Se encontraron fuentes, pero ninguna pasó la validación de formato o URL." : "Ningún proveedor devolvió una fuente para este título.")} color="0xD5B98AFF" width={950} height={70} />
      )}
      {props.item.playbackError ? (
        <label translation={[320, 520]} text={props.item.playbackError} color="0xD5B98AFF" width={950} height={54} />
      ) : null}
      <group translation={[320, 590]}>
        <FocusActionButton label="Volver al catálogo" onSelect={props.onReturn} width={460} />
      </group>
    </group>
  );
}

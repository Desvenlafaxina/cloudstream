import type { DemoTitle } from "../domain/demo-catalog";
import { isRokuPlayableSource } from "../domain/stream-format";
import { FocusActionButton } from "../components/FocusActionButton";

export function DetailScreen(props: {
  item: DemoTitle;
  initialFocusId: object;
  onPlayRoute: (sourceIndex: number) => void;
  onSelectEpisode: (episodeId: string) => void;
  onReturn: () => void;
}) {
  const playableSources = (props.item.playbackSources ?? [])
    .map((source, sourceIndex) => ({ source, sourceIndex }))
    .filter(({ source }) => isRokuPlayableSource(source));
  return (
    <group>
      <poster shaderCompatible uri={props.item.backdropUrl ?? props.item.posterUrl ?? ""} translation={[0, 0]} width={1370} height={430} loadDisplayMode="scaleToFill" effect={<effect borderRadius={22} />} visible={!!(props.item.backdropUrl || props.item.posterUrl)} />
      <rectangle width={1370} height={430} color="0x090B12D9" effect={<effect borderRadius={22} />} />
      <rectangle translation={[0, 410]} width={1370} height={20} color="0x10131DFF" />
      <poster shaderCompatible uri={props.item.posterUrl ?? ""} translation={[54, 70]} width={245} height={350} loadDisplayMode="scaleToFit" effect={<effect borderRadius={16} />} visible={!!props.item.posterUrl} />
      <rectangle translation={[54, 70]} width={245} height={350} color="0x242838FF" effect={<effect borderRadius={16} />} visible={!props.item.posterUrl} />
      <label translation={[340, 76]} text={props.item.title} color="0xFFFFFFFF" width={960} height={76} font="font:LargeBoldSystemFont" />
      <label translation={[340, 160]} text={[props.item.year ? String(props.item.year) : "", props.item.type === "movie" ? "Película" : props.item.type === "series" ? "Serie" : "Contenido", props.item.rating ? `★ ${props.item.rating}` : ""].filter(Boolean).join("   ·   ")} color="0xD4D7E2FF" width={940} height={40} />
      <label translation={[340, 218]} text={props.item.overview ?? "Sin descripción disponible."} color="0xE4E6EDFF" width={940} height={116} />
      {props.item.episodes && props.item.episodes.length > 0 ? (\n        <group translation={[54, 430]}>\n          <label text="EPISODIOS" color="0xAEB5C8FF" width={500} height={28} />\n          <group translation={[0, 38]}>\n            {props.item.episodes.slice(0, 6).map((episode, index) => (\n              <group translation={[index * 205, 0]}>\n                <FocusActionButton label={(episode.title || "Episodio " + (index + 1)).slice(0, 22)} onSelect={() => props.onSelectEpisode(episode.id)} width={190} />\n              </group>\n            ))}\n          </group>\n        </group>\n      ) : null}\n      {playableSources.length > 0 ? (
        <group translation={[340, 338]}>
          <FocusActionButton label="▶  VER AHORA" focusId={props.initialFocusId} onSelect={() => props.onPlayRoute(playableSources[0].sourceIndex)} width={360} />
          {playableSources.length > 1 ? (
            <group translation={[380, 0]}>
              <FocusActionButton label={`ELEGIR FUENTE (${playableSources.length})`} onSelect={() => props.onPlayRoute(playableSources[1].sourceIndex)} width={390} />
            </group>
          ) : null}
        </group>
      ) : (
        <label translation={[340, 354]} text={props.item.playbackStatus === "loading" ? "Buscando opciones de reproducción…" : "Todavía no hay una fuente reproducible para este título."} color="0xE7C58FFF" width={920} height={46} />
      )}
      <label translation={[54, 560]} text="FUENTES DISPONIBLES" color="0xAEB5C8FF" width={600} height={34} />
      {playableSources.length > 0 ? (
        <group translation={[54, 610]}>
          {playableSources.slice(0, 5).map(({ source, sourceIndex }, index) => (
            <group translation={[index * 258, 0]}>
              <FocusActionButton label={source.label.slice(0, 30)} focusId={index === 0 && playableSources.length === 0 ? props.initialFocusId : undefined} onSelect={() => props.onPlayRoute(sourceIndex)} width={238} />
            </group>
          ))}
        </group>
      ) : (
        <label translation={[54, 610]} text={props.item.playbackError ?? "El catálogo puede mostrar la ficha aunque no disponga de vídeo."} color="0xAEB5C8FF" width={1200} height={72} />
      )}
      <group translation={[54, 730]}>
        <FocusActionButton label="VOLVER" onSelect={props.onReturn} width={300} />
      </group>
    </group>
  );
}

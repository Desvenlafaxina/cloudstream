import { FocusBoundary, onPress } from "@roku-sdk/navigation";
import { createSignal } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import { isRokuPlayableSource } from "../domain/stream-format";
import { FocusActionButton } from "../components/FocusActionButton";

const episodeFocusRegionId = {};
const sourceFocusRegionId = {};
const episodeFocusIds = Array.from({ length: 6 }, () => ({}));
const sourceFocusIds = Array.from({ length: 5 }, () => ({}));

export function DetailScreen(props: {
  item: DemoTitle;
  initialFocusId: object;
  onPlayRoute: (sourceIndex: number) => void;
  onSelectEpisode: (episodeId: string) => void;
  onReturn: () => void;
}) {
  const [episodeWindowStart, setEpisodeWindowStart] = createSignal(0);
  const episodeCount = props.item.episodes?.length ?? 0;
  const maxEpisodeWindowStart = () => Math.max(0, episodeCount - 6);
  const visibleEpisodes = () => (props.item.episodes ?? []).slice(episodeWindowStart(), episodeWindowStart() + 6);
  const moveEpisodeWindow = (direction: -1 | 1) => {
    const next = Math.max(0, Math.min(maxEpisodeWindowStart(), episodeWindowStart() + direction));
    if (next !== episodeWindowStart()) setEpisodeWindowStart(next);
  };
  const playableSources = (props.item.playbackSources ?? [])
    .map((source, sourceIndex) => ({ source, sourceIndex }))
    .filter(({ source }) => isRokuPlayableSource(source));
  const selectedEpisode = props.item.episodes?.find(episode => episode.id === props.item.selectedEpisodeId);
  const typeLabel = props.item.type === "movie" ? "PELÍCULA" : props.item.type === "series" ? "SERIE" : props.item.type === "anime" ? "ANIME" : "CONTENIDO";
  const sourceStatus = () => props.item.playbackStatus === "loading"
    ? playableSources.length
      ? playableSources.length + " fuentes compatibles encontradas · buscando más servidores…"
      : "Buscando servidores disponibles…"
    : playableSources.length
      ? playableSources.length + " fuentes compatibles con Roku"
      : props.item.playbackError ?? "No se encontraron fuentes compatibles para este título.";

  return (
    <group>
      <poster shaderCompatible uri={props.item.backdropUrl ?? props.item.posterUrl ?? ""} width={1500} height={410} loadDisplayMode="scaleToFill" visible={!!(props.item.backdropUrl || props.item.posterUrl)} />
      <rectangle width={1500} height={410} color="0x08080BD9" />
      <rectangle width={1500} height={410} color="0x08080B66" />
      <rectangle translation={[0, 390]} width={1500} height={20} color="0x09090BFF" />
      <poster shaderCompatible uri={props.item.posterUrl ?? ""} translation={[42, 30]} width={250} height={340} loadDisplayMode="scaleToFit" effect={<effect borderRadius={12} />} visible={!!props.item.posterUrl} />
      {!props.item.posterUrl ? <rectangle translation={[42, 30]} width={250} height={340} color="0x242429FF" effect={<effect borderRadius={12} />} /> : null}
      <rectangle translation={[330, 28]} width={1120} height={342} color="0x09090BC9" effect={<effect borderRadius={14} />} />
      <rectangle translation={[330, 28]} width={7} height={342} color="0xE50914FF" />
      <label translation={[370, 54]} text={typeLabel + "  /  " + (props.item.providerId ?? "STREAMBOX").toUpperCase()} color="0xFF6670FF" width={1000} height={28} font="font:SmallBoldSystemFont" />
      <label translation={[370, 94]} text={props.item.title} color="0xFFFFFFFF" width={1030} height={74} font="font:LargeBoldSystemFont" />
      <label translation={[370, 174]} text={[props.item.year ? String(props.item.year) : "", props.item.rating ? "★ " + props.item.rating : "", props.item.language ?? "Español"].filter(Boolean).join("     ·     ")} color="0xE2E2E7FF" width={950} height={30} font="font:MediumBoldSystemFont" />
      <label translation={[370, 220]} text={(props.item.overview ?? "No hay una descripción disponible para este título.").slice(0, 230)} color="0xD0D0D6FF" width={990} height={76} />
      <group translation={[370, 302]}>
        {playableSources.length > 0 ? (
          <FocusActionButton label="▶  REPRODUCIR AHORA" focusId={props.initialFocusId} onSelect={() => props.onPlayRoute(playableSources[0].sourceIndex)} width={330} />
        ) : (
          <label text={props.item.playbackStatus === "loading" ? "BUSCANDO FUENTES…" : "SIN FUENTES REPRODUCIBLES"} color={props.item.playbackStatus === "loading" ? "0xFF737BFF" : "0xF0B86BFF"} width={610} height={42} font="font:MediumBoldSystemFont" />
        )}
      </group>
      <group translation={[0, 430]}>
        <label text={props.item.type === "movie" ? "DETALLES DE LA PELÍCULA" : "EPISODIOS Y TEMPORADAS"} color="0xFFFFFFFF" width={1000} height={32} font="font:MediumBoldSystemFont" />
        <label translation={[0, 38]} text={"Episodios " + episodeCount + " disponibles. " + (selectedEpisode ? "Seleccionado: " + selectedEpisode.title : props.item.type === "movie" ? "Película completa" : episodeCount ? "Selecciona un episodio para cargar sus fuentes." : "El proveedor no devolvió episodios para este título.")} color="0x92929AFF" width={1300} height={28} />
        {episodeCount > 0 ? (
          <FocusBoundary focusId={episodeFocusRegionId} navigation="horizontal" initialFocus={episodeFocusIds[0]} rememberLastFocus={true}
            onUnhandledKey={{ right: onPress(() => moveEpisodeWindow(1)), left: onPress(() => moveEpisodeWindow(-1)) }}>
            <group translation={[0, 78]}>
              {visibleEpisodes().map((episode, index) => (
                <group translation={[index * 238, 0]}>
                  <rectangle width={220} height={132} color={episode.id === props.item.selectedEpisodeId ? "0x3A171DFF" : "0x1A1A20FF"} effect={<effect borderRadius={10} borderWidth={episode.id === props.item.selectedEpisodeId ? 3 : 1} borderColor={episode.id === props.item.selectedEpisodeId ? "0xE50914FF" : "0x34343BFF"} />} />
                  <label translation={[16, 12]} text={"EPISODIO " + String(episodeWindowStart() + index + 1).padStart(2, "0")} color="0xFF737BFF" width={188} height={22} font="font:SmallBoldSystemFont" />
                  <label translation={[16, 42]} text={episode.title} color="0xFFFFFFFF" width={188} height={28} font="font:MediumBoldSystemFont" />
                  <group translation={[0, 78]}><FocusActionButton label="VER EPISODIO  ›" focusId={episodeFocusIds[index]} onSelect={() => props.onSelectEpisode(episode.id)} width={220} compact={true} /></group>
                </group>
              ))}
            </group>
          </FocusBoundary>
        ) : null}
        {episodeCount > 6 ? <label translation={[1160, 92]} text={(episodeWindowStart() + 1) + "–" + Math.min(episodeCount, episodeWindowStart() + 6) + " / " + episodeCount} color="0x92929AFF" width={280} height={26} /> : null}
      </group>
      <group translation={[0, episodeCount > 0 ? 640 : 540]}>
        <rectangle width={1450} height={180} color="0x17171DFF" effect={<effect borderRadius={14} />} />
        <rectangle width={6} height={180} color="0xE50914FF" />
        <label translation={[28, 20]} text="SERVIDORES DISPONIBLES" color="0xFFFFFFFF" width={800} height={30} font="font:MediumBoldSystemFont" />
        <label translation={[28, 56]} text={sourceStatus().slice(0, 170)} color="0xB9B9C1FF" width={1360} height={38} />
        {playableSources.length > 0 ? (
          <FocusBoundary focusId={sourceFocusRegionId} navigation="horizontal" initialFocus={sourceFocusIds[0]} rememberLastFocus={true}>
            <group translation={[28, 100]}>
              {playableSources.slice(0, 5).map(({ source, sourceIndex }, index) => (
                <group translation={[index * 250, 0]}>
                  <FocusActionButton label={source.label.slice(0, 28)} focusId={sourceFocusIds[index]} onSelect={() => props.onPlayRoute(sourceIndex)} width={232} compact={true} />
                </group>
              ))}
            </group>
          </FocusBoundary>
        ) : null}
      </group>
      <group translation={[1170, 850]}>
        <FocusActionButton label="←  VOLVER" onSelect={props.onReturn} width={250} compact={true} />
      </group>
    </group>
  );
}

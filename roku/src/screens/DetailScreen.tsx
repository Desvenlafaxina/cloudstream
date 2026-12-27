import { FocusBoundary } from "@roku-sdk/navigation";
import { createSignal } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import { isRokuPlayableSource } from "../domain/stream-format";
import { FocusActionButton } from "../components/FocusActionButton";

const episodeFocusRegionId = {};
const sourceFocusRegionId = {};
const episodeFocusIds = Array.from({ length: 6 }, () => ({}));
const episodePagerFocusIds = [{}, {}];
const episodePagerFocusRegionId = {};
const sourceFocusIds = Array.from({ length: 5 }, () => ({}));

export function DetailScreen(props: {
  item: DemoTitle;
  initialFocusId: object;
  onPlayRoute: (sourceIndex: number) => void;
  onSelectEpisode: (episodeId: string) => void;
  onReturn: () => void;
}) {
  const [episodePage, setEpisodePage] = createSignal(0);
  const episodeCount = props.item.episodes?.length ?? 0;
  const episodePageCount = Math.max(1, Math.ceil(episodeCount / 6));
  const visibleEpisodes = (props.item.episodes ?? []).slice(episodePage() * 6, episodePage() * 6 + 6);
  const playableSources = (props.item.playbackSources ?? [])
    .map((source, sourceIndex) => ({ source, sourceIndex }))
    .filter(({ source }) => isRokuPlayableSource(source));
  const selectedEpisode = props.item.episodes?.find(episode => episode.id === props.item.selectedEpisodeId);
  const typeLabel = props.item.type === "movie" ? "PELÍCULA" : props.item.type === "series" ? "SERIE" : props.item.type === "anime" ? "ANIME" : "CONTENIDO";

  return (
    <group>
      <poster shaderCompatible uri={props.item.backdropUrl ?? props.item.posterUrl ?? ""} width={1370} height={390} loadDisplayMode="scaleToFill" visible={!!(props.item.backdropUrl || props.item.posterUrl)} />
      <rectangle width={1370} height={390} color="0x07111DEB" />
      <rectangle translation={[310, 28]} width={1020} height={334} color="0x101D2DEB" effect={<effect borderRadius={22} />} />
      <rectangle translation={[310, 28]} width={6} height={334} color="0xA7E8C5FF" effect={<effect borderRadius={3} />} />
      <rectangle translation={[0, 360]} width={1370} height={30} color="0x0E191EFF" />
      <poster shaderCompatible uri={props.item.posterUrl ?? ""} translation={[48, 38]} width={244} height={326} loadDisplayMode="scaleToFit" effect={<effect borderRadius={16} />} visible={!!props.item.posterUrl} />
      <rectangle translation={[48, 38]} width={244} height={326} color="0x18283AFF" effect={<effect borderRadius={16} />} visible={!props.item.posterUrl} />
      <label translation={[330, 48]} text={typeLabel} color="0xA7E8C5FF" width={700} height={28} font="font:SmallBoldSystemFont" />
      <label translation={[330, 88]} text={props.item.title} color="0xFFFFFFFF" width={980} height={74} font="font:LargeBoldSystemFont" />
      <label translation={[330, 168]} text={[props.item.year ? String(props.item.year) : "", props.item.rating ? "★ " + props.item.rating : "", props.item.providerId ?? ""].filter(Boolean).join("     ·     ")} color="0xB9CBC4FF" width={900} height={34} />
      <label translation={[330, 220]} text={(props.item.overview ?? "No hay una descripción disponible para este título.").slice(0, 260)} color="0xE3EBE5FF" width={940} height={92} />
      <group translation={[330, 320]}>
        {playableSources.length > 0 ? (
          <FocusActionButton label="▶  REPRODUCIR" focusId={props.initialFocusId} onSelect={() => props.onPlayRoute(playableSources[0].sourceIndex)} width={300} />
        ) : (
          <label text={props.item.playbackStatus === "loading" ? "BUSCANDO FUENTES…" : "SIN FUENTES REPRODUCIBLES"} color={props.item.playbackStatus === "loading" ? "0xA7E8C5FF" : "0xE6B978FF"} width={520} height={42} font="font:MediumBoldSystemFont" />
        )}
      </group>

      <rectangle translation={[28, 402]} width={1314} height={166} color="0x14252BFF" effect={<effect borderRadius={18} />} />
      <label translation={[48, 420]} text="TEMPORADA Y EPISODIOS" color="0xF4F7FCFF" width={700} height={34} font="font:MediumBoldSystemFont" />
      <label translation={[48, 454]} text={selectedEpisode ? "Seleccionado: " + selectedEpisode.title : "Elige un episodio para consultar sus fuentes."} color="0xA4B6B0FF" width={1100} height={28} />
      {episodeCount > 0 ? (
        <>
          <FocusBoundary focusId={episodeFocusRegionId} navigation="horizontal" initialFocus={episodeFocusIds[0]} rememberLastFocus={true}>
            <group translation={[48, 496]}>
              {visibleEpisodes.map((episode, index) => (
                <group translation={[index * 126, 0]}>
                  <FocusActionButton
                    label={String(episode.episode ?? episodePage() * 6 + index + 1)}
                    focusId={episodeFocusIds[index]}
                    onSelect={() => props.onSelectEpisode(episode.id)}
                    width={116}
                    compact={true}
                  />
                </group>
              ))}
            </group>
          </FocusBoundary>
          {episodePageCount > 1 ? (
            <>
              <FocusBoundary focusId={episodePagerFocusRegionId} navigation="horizontal" initialFocus={episodePagerFocusIds[0]} rememberLastFocus={true}>
              <group translation={[820, 496]}>
                <group>
                  <FocusActionButton label="‹" focusId={episodePagerFocusIds[0]} width={72} compact={true} onSelect={() => setEpisodePage(page => Math.max(0, page - 1))} />
                </group>
                <group translation={[86, 0]}>
                  <FocusActionButton label="›" focusId={episodePagerFocusIds[1]} width={72} compact={true} onSelect={() => setEpisodePage(page => Math.min(episodePageCount - 1, page + 1))} />
                </group>
              </group>
              </FocusBoundary>
              <label translation={[990, 506]} text={(episodePage() + 1) + " / " + episodePageCount} color="0xA4B6B0FF" width={100} height={28} />
            </>
          ) : null}
        </>
      ) : (
        <label translation={[48, 496]} text={props.item.type === "movie" ? "Película completa" : "El proveedor no devolvió episodios para este título."} color="0xA4B6B0FF" width={1000} height={34} />
      )}

      <rectangle translation={[28, 584]} width={1314} height={228} color="0x14252BFF" effect={<effect borderRadius={18} />} />
      <rectangle translation={[48, 590]} width={1270} height={2} color="0x2A4140FF" />
      <label translation={[48, 616]} text="FUENTES DISPONIBLES" color="0xF4F7FCFF" width={600} height={34} font="font:MediumBoldSystemFont" />
      <label translation={[48, 652]} text={playableSources.length ? playableSources.length + " opción(es) compatibles con Roku" : (props.item.playbackError ?? "Las fuentes aparecerán aquí cuando el proveedor encuentre una URL compatible.")} color="0xA4B6B0FF" width={1200} height={42} />
      {playableSources.length > 0 ? (
        <FocusBoundary focusId={sourceFocusRegionId} navigation="horizontal" initialFocus={sourceFocusIds[0]} rememberLastFocus={true}>
          <group translation={[48, 704]}>
          {playableSources.slice(0, 5).map(({ source, sourceIndex }, index) => (
            <group translation={[index * 250, 0]}>
              <FocusActionButton label={source.label.slice(0, 28)} focusId={sourceFocusIds[index]} onSelect={() => props.onPlayRoute(sourceIndex)} width={232} />
            </group>
          ))}
          </group>
        </FocusBoundary>
      ) : null}
      <group translation={[1010, 830]}>
        <FocusActionButton label="VOLVER" onSelect={props.onReturn} width={260} />
      </group>
    </group>
  );
}
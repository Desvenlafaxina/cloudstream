import { FocusBoundary } from "@roku-sdk/navigation";
import { createSignal, onMount } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import { isRokuPlayableSource } from "../domain/stream-format";
import { FocusActionButton } from "../components/FocusActionButton";
import { AppRepository, RokuRegistryStorage } from "../services/storage";

const repository = new AppRepository(new RokuRegistryStorage());

const episodeFocusRegionId = {};
const sourceFocusRegionId = {};
const episodeFocusIds = Array.from({ length: 6 }, () => ({}));
const sourceFocusIds = Array.from({ length: 5 }, () => ({}));

function episodeDuration(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) return "";
  return Math.max(1, Math.round(durationMs / 60000)) + " min";
}

export function DetailScreen(props: {
  item: DemoTitle;
  initialFocusId: object;
  onPlayRoute: (sourceIndex: number) => void;
  onSelectEpisode: (episodeId: string) => void;
  onReturn: () => void;
}) {
  const [episodeWindowStart, setEpisodeWindowStart] = createSignal(0);
  const [isFavorite, setIsFavorite] = createSignal(false);
  onMount(() => { void repository.getFavorites().then(items => setIsFavorite(items.some(item => item.id === props.item.id))); });
  const toggleFavorite = () => { const next = !isFavorite(); void repository.setFavorite(props.item, next).then(() => setIsFavorite(next)).catch(error => console.warn("Could not update Mi lista", error)); };
  const episodeCount = props.item.episodes?.length ?? 0;
  const maxEpisodeWindowStart = () => Math.max(0, episodeCount - 6);
  const visibleEpisodes = () => (props.item.episodes ?? []).slice(episodeWindowStart(), episodeWindowStart() + 6);
  const playableSources = (props.item.playbackSources ?? [])
    .map((source, sourceIndex) => ({ source, sourceIndex }))
    .filter(({ source }) => isRokuPlayableSource(source));
  const selectedEpisode = props.item.episodes?.find(episode => episode.id === props.item.selectedEpisodeId);
  const typeLabel = props.item.type === "movie" ? "PELÍCULA" : props.item.type === "series" ? "SERIE" : props.item.type === "anime" ? "ANIME" : "CONTENIDO";
  const moveEpisodeWindow = (direction: -1 | 1) => {
    setEpisodeWindowStart(value => Math.max(0, Math.min(maxEpisodeWindowStart(), value + direction)));
  };

  return (
    <group>
      <poster shaderCompatible uri={props.item.backdropUrl ?? props.item.posterUrl ?? ""} width={1370} height={370} loadDisplayMode="scaleToFill" visible={!!(props.item.backdropUrl || props.item.posterUrl)} />
      <rectangle width={1370} height={350} color="0x071A18D9"
        effect={<effect borderRadius={28} borderWidth={1} borderColor="0x315C49FF" />} />
      <rectangle translation={[0, 0]} width={7} height={370} color="0x6DE0A7FF" />
      <poster shaderCompatible uri={props.item.posterUrl ?? ""} translation={[34, 28]} width={230} height={314} loadDisplayMode="scaleToFit" effect={<effect borderRadius={14} />} visible={!!props.item.posterUrl} />
      <label translation={[300, 28]} text={"FICHA DE CONTENIDO  /  " + typeLabel + "  /  " + (props.item.providerId ?? "STREAMBOX").toUpperCase()} color="0x8AE7B7FF" width={800} height={26} font="font:SmallBoldSystemFont" />
      <label translation={[300, 62]} text={props.item.title} color="0xFFFFFFFF" width={1000} height={62} font="font:LargeBoldSystemFont" />
      <label translation={[300, 132]} text={[props.item.rating ? "★ " + props.item.rating : "", props.item.year ? String(props.item.year) : "", ...(props.item.genres ?? [])].filter(Boolean).join("   ·   ")} color="0xE4E0E2FF" width={1020} height={30} />
      <label translation={[300, 172]} text={(props.item.overview ?? "No hay una sinopsis disponible para este título.").slice(0, 360)} color="0xD0C9CDFF" width={1010} height={82} />
      <group translation={[300, 280]}>
        {playableSources.length > 0 ? (
          <FocusActionButton label="▶  REPRODUCIR" focusId={props.initialFocusId} onSelect={() => props.onPlayRoute(playableSources[0].sourceIndex)} width={270} />
        ) : (
          <label text={props.item.playbackStatus === "loading" ? "BUSCANDO FUENTES…" : "SIN FUENTES REPRODUCIBLES"} color={props.item.playbackStatus === "loading" ? "0xFF6670FF" : "0xE6B978FF"} width={520} height={42} font="font:MediumBoldSystemFont" />
        )}
      </group>

      <group translation={[600, 280]}>
        <FocusActionButton label={isFavorite() ? "✓  EN MI LISTA" : "+  MI LISTA"} active={isFavorite()} onSelect={toggleFavorite} width={250} compact={true} />
      </group>

      <rectangle translation={[16, 430]} width={1338} height={370} color="0x0C211BFF"
        effect={<effect borderRadius={22} borderWidth={1} borderColor="0x244838FF" />} />
      <label translation={[28, 374]} text={episodeCount > 0 ? "EPISODIOS" : "DETALLES"} color="0xFFFFFFFF" width={700} height={34} font="font:MediumBoldSystemFont" />
      <label translation={[28, 408]} text={selectedEpisode ? "Seleccionado: " + selectedEpisode.title : (props.item.type === "movie" ? "Película completa" : "El proveedor todavía no ha devuelto episodios.")} color="0xAAA2A7FF" width={1100} height={28} />
      {episodeCount > 0 ? (
        <>
          <FocusBoundary focusId={episodeFocusRegionId} navigation="vertical" initialFocus={episodeFocusIds[0]} rememberLastFocus={true}>
            <group translation={[28, 448]}>
              {visibleEpisodes().map((episode, index) => {
                const number = episode.episode ?? (episodeWindowStart() + index + 1);
                const duration = episodeDuration(episode.durationMs);
                return (
                  <group translation={[0, index * 58]}>
                    <FocusActionButton
                      label={String(number) + ".  " + episode.title + (duration ? "    ·    " + duration : "")}
                      focusId={episodeFocusIds[index]}
                      onSelect={() => props.onSelectEpisode(episode.id)}
                      width={920}
                      compact={true}
                    />
                  </group>
                );
              })}
            </group>
          </FocusBoundary>
          <group translation={[980, 454]}>
            <FocusActionButton label="▲ ANTERIORES" width={300} compact={true} onSelect={() => moveEpisodeWindow(-1)} />
            <group translation={[0, 54]}>
              <FocusActionButton label="SIGUIENTES ▼" width={300} compact={true} onSelect={() => moveEpisodeWindow(1)} />
            </group>
            <label translation={[0, 116]} text={(episodeWindowStart() + 1) + "–" + Math.min(episodeCount, episodeWindowStart() + 6) + " de " + episodeCount} color="0xAAA2A7FF" width={300} height={28} />
          </group>
        </>
      ) : (
        <label translation={[28, 454]} text={props.item.playbackStatus === "loading" ? "Consultando episodios y fuentes del proveedor…" : "Sin episodios disponibles para mostrar."} color="0xAAA2A7FF" width={1000} height={34} />
      )}

      <rectangle translation={[16, 816]} width={1338} height={166} color="0x0C211BFF"
        effect={<effect borderRadius={22} borderWidth={1} borderColor="0x244838FF" />} />
      <rectangle translation={[28, 826]} width={1314} height={2} color="0x285E46FF" />
      <label translation={[28, 844]} text="FUENTES DISPONIBLES" color="0xFFFFFFFF" width={600} height={30} font="font:SmallBoldSystemFont" />
      <label translation={[28, 878]} text={playableSources.length ? playableSources.length + " opción(es) compatibles con Roku" : (props.item.playbackError ?? "Las fuentes compatibles aparecerán aquí cuando termine la búsqueda.")} color="0xAAA2A7FF" width={1240} height={34} />
      {playableSources.length > 0 ? (
        <FocusBoundary focusId={sourceFocusRegionId} navigation="horizontal" initialFocus={sourceFocusIds[0]} rememberLastFocus={true}>
          <group translation={[28, 920]}>
            {playableSources.slice(0, 5).map(({ source, sourceIndex }, index) => (
              <group translation={[index * 250, 0]}>
                <FocusActionButton label={source.label.slice(0, 26)} focusId={sourceFocusIds[index]} onSelect={() => props.onPlayRoute(sourceIndex)} width={232} compact={true} />
              </group>
            ))}
          </group>
        </FocusBoundary>
      ) : null}
      <group translation={[1080, 296]}>
        <FocusActionButton label="VOLVER" onSelect={props.onReturn} width={240} compact={true} />
      </group>
    </group>
  );
}

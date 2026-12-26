import { createSignal } from "@roku-sdk/solid";
import { VoiceTextEditBox } from "@roku-sdk/components";
import {
  defineAnchorNode,
  type AnchorNodeImplementation,
} from "@roku-sdk/rsg-ts";
import providerConfigs from "../config/providers.json";
import type { JsonProviderConfig } from "../services/http-json-provider";
import { HttpJsonProvider } from "../services/http-json-provider";
import { DailymotionProvider } from "../services/dailymotion-provider";
import { ProviderRegistry } from "../services/provider-registry";
import { PlaybackSession } from "../services/playback-session";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
import type { MediaRow } from "../domain/provider";
import { PlayerScreen } from "./player-screen";

const CloudStreamAppDescriptor = {
  componentName: "CloudStreamApp",
  extends: "Group" as const,
  inputFields: {},
  outputFields: {},
};

const registry = new ProviderRegistry();
registry.register(new DailymotionProvider());
for (const config of providerConfigs as JsonProviderConfig[]) {
  try {
    registry.register(new HttpJsonProvider(config));
  } catch (error) {
    console.warn("CloudStream provider configuration rejected", error);
  }
}
const playback = new PlaybackSession();

const CloudStreamApp: AnchorNodeImplementation<
  typeof CloudStreamAppDescriptor
> = () => {
  const [activeSection, setActiveSection] = createSignal("Inicio");
  const [rows, setRows] = createSignal<MediaRow[]>([]);
  const [selectedMedia, setSelectedMedia] = createSignal<MediaCard | undefined>();
  const [episodes, setEpisodes] = createSignal<MediaEpisode[]>([]);
  const [sources, setSources] = createSignal<PlaybackSource[]>([]);
  const [playing, setPlaying] = createSignal<PlaybackSource | undefined>();
  const [message, setMessage] = createSignal("Proveedor secundario disponible: Dailymotion. Configura proveedores autorizados para completar el catálogo.");
  const [busy, setBusy] = createSignal(false);
  const [playbackState, setPlaybackState] = createSignal("idle");
  const [searchQuery, setSearchQuery] = createSignal("");
  const [searchResults, setSearchResults] = createSignal<MediaCard[]>([]);

  const loadHome = async () => {
    setBusy(true);
    setMessage("Cargando catálogo...");
    try {
      const result = await registry.getHomeRows();
      setRows(result);
      setMessage(result.length ? "" : "No hay proveedores configurados o no devolvieron contenido.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo cargar el catálogo.");
    } finally {
      setBusy(false);
    }
  };

  const openMedia = async (item: MediaCard) => {
    setSelectedMedia(item);
    setEpisodes([]);
    setSources([]);
    setPlaying(undefined);
    setBusy(true);
    setMessage("Cargando información...");
    const provider = item.providerId ? registry.get(item.providerId) : undefined;
    if (!provider) {
      setMessage("No se encontró el proveedor que entregó este título.");
      setBusy(false);
      return;
    }
    try {
      const [episodeList, sourceList] = await Promise.all([
        provider.getEpisodes(item.id).catch(() => []),
        provider.getPlaybackSources(item.id).catch(() => []),
      ]);
      setEpisodes(episodeList);
      setSources(sourceList);
      setMessage(episodeList.length ? "Selecciona un episodio." :
        sourceList.length ? "Selecciona una fuente para reproducir." :
        "El proveedor no devolvió episodios ni fuentes.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo abrir el título.");
    } finally {
      setBusy(false);
    }
  };

  const loadEpisodeSources = async (episode: MediaEpisode) => {
    const item = selectedMedia();
    const provider = item?.providerId ? registry.get(item.providerId) : undefined;
    if (!item || !provider) return;
    setBusy(true);
    setMessage("Buscando fuentes...");
    try {
      const result = await provider.getPlaybackSources(item.id, episode.id);
      setSources(result);
      setMessage(result.length ? "Selecciona una fuente." : "No hay fuentes para este episodio.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudieron cargar las fuentes.");
    } finally {
      setBusy(false);
    }
  };

  const runSearch = async () => {
    if (!searchQuery().trim()) {
      setMessage("Escribe el título que quieres buscar.");
      return;
    }
    setBusy(true);
    setMessage("Buscando en los proveedores configurados...");
    try {
      const result = await registry.search(searchQuery());
      setSearchResults(result);
      setMessage(result.length ? "" : "No se encontraron resultados.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo completar la búsqueda.");
    } finally {
      setBusy(false);
    }
  };

  const startPlayback = (source: PlaybackSource) => {
    playback.load(source);
    if (playback.state.status === "error") {
      setMessage(playback.state.error ?? "Fuente no compatible.");
      return;
    }
    setPlaying(source);
    setPlaybackState("loading");
    setMessage("");
  };

  void loadHome();

  const sections = ["Inicio", "Buscar", "Favoritos", "Ajustes"];
  return (
    <group>
      <rectangle color="0x101014FF" width={1920} height={1080} />
      {playing() ? (
        <group>
          {PlayerScreen({
            source: playing()!,
            title: selectedMedia()?.title ?? "CloudStream",
            onState: state => {
              playback.onNativeState(state);
              setPlaybackState(state);
            },
            onPosition: seconds => playback.onPosition(seconds, playback.state.durationSeconds),
            onDuration: seconds => playback.onPosition(playback.state.positionSeconds, seconds),
            onError: error => {
              playback.onNativeError(error);
              setPlaybackState("error");
              setMessage(error);
            },
          })}
          <button
            text="Volver"
            translation={[80, 60]}
            onButtonSelected={() => {
              setPlaying(undefined);
              playback.reset();
              setPlaybackState("idle");
            }}
          />
        </group>
      ) : (
        <group>
          <label color="0xFFFFFFFF" translation={[90, 48]} text="CloudStream" width={600} height={76} />
          <label color="0x9D9DA8FF" translation={[92, 124]} text="ROKU EDITION" width={350} height={32} />
          <group translation={[90, 190]}>
            {sections.map((section, index) => (
              <button
                translation={[index * 230, 0]}
                text={section}
                onButtonSelected={() => {
                  setActiveSection(section);
                  if (section === "Inicio") void loadHome();
                  else if (section === "Buscar") { setSearchResults([]); setMessage("Escribe un título y pulsa Buscar."); }
                  else if (section === "Favoritos") setMessage("Los favoritos aparecerán al conectar el almacenamiento Roku.");
                  else setMessage("Ajustes: idioma español · subtítulos del sistema Roku.");
                }}
              />
            ))}
          </group>
          {selectedMedia() ? (
            <group translation={[90, 300]}>
              <label color="0xFFFFFFFF" text={selectedMedia()!.title} width={1600} height={70} />
              <label color="0xBDBDC7FF" text={selectedMedia()!.overview ?? "Sin descripción disponible."} width={1600} height={90} />
              {episodes().map((episode, index) => (
                <button
                  translation={[index * 360, 130]}
                  text={episode.title}
                  onButtonSelected={() => void loadEpisodeSources(episode)}
                />
              ))}
              {sources().map((source, index) => (
                <button
                  translation={[index * 360, 230]}
                  text={source.label}
                  onButtonSelected={() => startPlayback(source)}
                />
              ))}
              <button translation={[0, 330]} text="Atrás al catálogo" onButtonSelected={() => {
                setSelectedMedia(undefined);
                setEpisodes([]);
                setSources([]);
                setMessage("");
              }} />
            </group>
          ) : activeSection() === "Buscar" ? (
            <group translation={[90, 300]}>
              <label color="0xFFFFFFFF" text="Buscar contenido" width={1500} height={66} />
              <VoiceTextEditBox
                translation={[0, 90]}
                text={searchQuery()}
                active={true}
                hintText="Escribe el nombre de una película o serie"
                maxTextLength={100}
                voiceEnabled={false}
                voiceTextBoxWidth={1050}
                cursorPosition={searchQuery().length}
                clearOnDownKey={false}
                secureMode={false}
                textColor="0xFFFFFFFF"
                hintTextColor="0x888888FF"
                backgroundUri=""
                leadingEllipsis={false}
                onText={setSearchQuery}
              />
              <button translation={[1100, 90]} text="Buscar" onButtonSelected={() => void runSearch()} />
              <label translation={[0, 170]} color="0xBDBDC7FF" text={busy() ? "Buscando..." : message()} width={1600} height={70} />
              {searchResults().map((item, index) => (
                <button translation={[index * 340, 270]} text={item.title} onButtonSelected={() => void openMedia(item)} />
              ))}
            </group>
          ) : activeSection() === "Favoritos" ? (
            <group translation={[90, 300]}>
              <label color="0xFFFFFFFF" text="Favoritos" width={1500} height={66} />
              <label color="0xBDBDC7FF" text="El almacenamiento persistente de Roku se integrará en la siguiente fase." width={1600} height={80} />
            </group>
          ) : activeSection() === "Ajustes" ? (
            <group translation={[90, 300]}>
              <label color="0xFFFFFFFF" text="Ajustes" width={1500} height={66} />
              <label color="0xBDBDC7FF" text="Idioma: Español · Subtítulos: configuración del sistema Roku · Reproducción: nativa." width={1600} height={80} />
              <label color="0x85858FFF" translation={[0, 100]} text={`Proveedores conectados: ${registry.list().length}`} width={1000} height={45} />
            </group>
          ) : (
            <group translation={[90, 300]}>
              <label color="0xFFFFFFFF" text="Inicio" width={1500} height={66} />
              <label color="0xBDBDC7FF" text={busy() ? "Cargando..." : message()} width={1600} height={75} />
              {rows().map((row, rowIndex) => (
                <group translation={[0, rowIndex * 190]}>
                  <label color="0xFFFFFFFF" text={row.title} width={1500} height={58} />
                  {row.items.map((item, itemIndex) => (
                    <button
                      translation={[itemIndex * 310, 65]}
                      text={item.title}
                      onButtonSelected={() => void openMedia(item)}
                    />
                  ))}
                </group>
              ))}
            </group>
          )}
          <label color="0x85858FFF" translation={[90, 1010]} text={`Estado del reproductor: ${playbackState()}`} width={1000} height={36} />
        </group>
      )}
    </group>
  );
};

export default defineAnchorNode(CloudStreamAppDescriptor, CloudStreamApp);

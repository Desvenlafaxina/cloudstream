import { createSignal } from "@roku-sdk/solid";
import { VoiceTextEditBox, ButtonRow, ButtonGroup, Focusable, FocusableGroup, KeyHandler } from "@roku-sdk/components";
import { defineAnchorNode, type AnchorNodeImplementation } from "@roku-sdk/rsg-ts";
import providerConfigs from "../config/providers.json";
import catalogConfig from "../config/catalog.json";
import type { JsonProviderConfig } from "../services/http-json-provider";
import { HttpJsonProvider } from "../services/http-json-provider";
import { DailymotionProvider } from "../services/dailymotion-provider";
import { InternetArchiveProvider } from "../services/internet-archive-provider";
import { TvMazeProvider } from "../services/tvmaze-provider";
import { KitsuProvider } from "../services/kitsu-provider";
import { TmdbMovieProvider } from "../services/tmdb-movie-provider";
import { ProviderRegistry } from "../services/provider-registry";
import { PlaybackSession } from "../services/playback-session";
import type { MediaCard, MediaEpisode, PlaybackSource, CloudStreamMediaType } from "../domain/media";
import type { MediaRow } from "../domain/provider";
import { PlayerScreen } from "./player-screen";
import { AppRepository, RokuRegistryStorage } from "../services/storage";

const CloudStreamAppDescriptor = { componentName: "CloudStreamApp", extends: "Group" as const, inputFields: {}, outputFields: {} };
const registry = new ProviderRegistry();
const tmdbKey = (catalogConfig as { tmdbApiKey?: string }).tmdbApiKey || "";
const providerFactories: Record<string, () => import("../domain/provider").CloudStreamProvider> = {
  "internet-archive": () => new InternetArchiveProvider(),
  "tmdb-movies": () => new TmdbMovieProvider(tmdbKey),
  "tvmaze": () => new TvMazeProvider(),
  "kitsu": () => new KitsuProvider(),
  "dailymotion": () => new DailymotionProvider(),
};
const providerCatalog = [
  { id: "internet-archive", name: "Internet Archive", detail: "Vídeos y películas públicas; disponibilidad según derechos y formato." },
  { id: "tmdb-movies", name: "TMDB · Películas", detail: "Pósteres, fichas y búsqueda. No proporciona archivos de vídeo." },
  { id: "tvmaze", name: "TVmaze · Series", detail: "Catálogo, fichas y episodios. No proporciona archivos de vídeo." },
  { id: "kitsu", name: "Kitsu · Anime", detail: "Catálogo y episodios de anime. No proporciona archivos de vídeo." },
  { id: "dailymotion", name: "Dailymotion", detail: "Vídeos públicos; reproducción solo si entrega una fuente compatible." },
];
for (const config of providerConfigs as JsonProviderConfig[]) {
  try { registry.register(new HttpJsonProvider(config)); }
  catch (error) { console.warn("CloudStream provider configuration rejected", error); }
}
const playback = new PlaybackSession();
const deviceStorage = new RokuRegistryStorage();
const repository = new AppRepository(deviceStorage);
const categories: Array<{ label: string; type?: CloudStreamMediaType }> = [
  { label: "Todo" }, { label: "Películas", type: "movie" },
  { label: "Series", type: "series" }, { label: "Anime", type: "anime" },
  { label: "Videos públicos", type: "other" },
];
const CloudStreamApp: AnchorNodeImplementation<typeof CloudStreamAppDescriptor> = () => {
  const [activeSection, setActiveSection] = createSignal("Inicio");
  const [category, setCategory] = createSignal<CloudStreamMediaType | "all">("all");
  const [rows, setRows] = createSignal<MediaRow[]>([]);
  const [selectedMedia, setSelectedMedia] = createSignal<MediaCard | undefined>();
  const [episodes, setEpisodes] = createSignal<MediaEpisode[]>([]);
  const [sources, setSources] = createSignal<PlaybackSource[]>([]);
  const [playing, setPlaying] = createSignal<PlaybackSource | undefined>();
  const [message, setMessage] = createSignal("Catálogo de películas, series, anime y videos públicos.");
  const [busy, setBusy] = createSignal(false);
  const [playbackState, setPlaybackState] = createSignal("idle");
  const [searchQuery, setSearchQuery] = createSignal("");
  const [searchResults, setSearchResults] = createSignal<MediaCard[]>([]);
  const [providerManifestText, setProviderManifestText] = createSignal("");
  const [customProviderIds, setCustomProviderIds] = createSignal<string[]>([]);
  const [favorites, setFavorites] = createSignal<MediaCard[]>([]);
  const [history, setHistory] = createSignal<MediaCard[]>([]);
  const [storageReady, setStorageReady] = createSignal(false);
  const favoriteItems = () => favorites();
  const historyItems = () => history();
  const refreshSavedData = async () => {
    try {
      const [savedFavorites, savedHistory] = await Promise.all([repository.getFavorites(), repository.getHistory()]);
      setFavorites(savedFavorites); setHistory(savedHistory); setStorageReady(true);
    } catch (error) { console.warn("Roku registry unavailable", error); setMessage("No se pudo acceder al almacenamiento del dispositivo."); }
  };
  const toggleFavorite = async (item: MediaCard) => {
    const next = !favorites().some(saved => saved.id === item.id);
    try {
      await repository.setFavorite(item, next);
      setFavorites(await repository.getFavorites());
      setMessage(next ? "Añadido a favoritos." : "Eliminado de favoritos.");
    } catch { setMessage("No se pudo guardar el favorito en el dispositivo."); }
  };
  const loadHome = async () => {
    setBusy(true); setMessage("Cargando catálogo...");
    try {
      const result = await registry.getHomeRows();
      setRows(result);
      setMessage(result.length ? "" : "No se pudo obtener contenido. Revisa la conexión de red.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo cargar el catálogo."); }
    finally { setBusy(false); }
  };
  const visibleRows = () => rows().map(row => ({
    ...row, items: category() === "all" ? row.items : row.items.filter(item => item.type === category()),
  })).filter(row => row.items.length > 0);
  const openMedia = async (item: MediaCard) => {
    setSelectedMedia(item); setEpisodes([]); setSources([]); setPlaying(undefined);
    try { await repository.addHistory(item); setHistory(await repository.getHistory()); } catch (error) { console.warn("Could not save watch history", error); }
    setBusy(true); setMessage("Cargando información...");
    const provider = item.providerId ? registry.get(item.providerId) : undefined;
    if (!provider) { setMessage("No se encontró el proveedor de este título."); setBusy(false); return; }
    try {
      const [episodeList, sourceList] = await Promise.all([
        provider.getEpisodes(item.id).catch(() => []),
        provider.getPlaybackSources(item.id).catch(() => []),
      ]);
      setEpisodes(episodeList); setSources(sourceList);
      if (sourceList.length) setMessage("Fuente disponible. Selecciona para reproducir.");
      else if (episodeList.length) setMessage("Ficha y episodios disponibles. No hay fuente de reproducción configurada.");
      else setMessage("Ficha informativa. Este catálogo no proporciona reproducción.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo abrir el título."); }
    finally { setBusy(false); }
  };
  const loadEpisodeSources = async (episode: MediaEpisode) => {
    const item = selectedMedia(); const provider = item?.providerId ? registry.get(item.providerId) : undefined;
    if (!item || !provider) return;
    setBusy(true); setMessage("Buscando fuentes autorizadas...");
    try {
      const result = await provider.getPlaybackSources(item.id, episode.id);
      setSources(result); setMessage(result.length ? "Selecciona una fuente." : "No hay fuente de reproducción para este episodio.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudieron cargar las fuentes."); }
    finally { setBusy(false); }
  };
  const runSearch = async () => {
    if (!searchQuery().trim()) { setMessage("Escribe el título que quieres buscar."); return; }
    setBusy(true); setMessage("Buscando en películas, series y anime...");
    try {
      const result = await registry.search(searchQuery());
      setSearchResults(result); setMessage(result.length ? "" : "No se encontraron resultados.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo completar la búsqueda."); }
    finally { setBusy(false); }
  };
  const startPlayback = (source: PlaybackSource) => {
    playback.load(source);
    if (playback.state.status === "error") { setMessage(playback.state.error ?? "Fuente no compatible."); return; }
    setPlaying(source); setPlaybackState("loading"); setMessage("");
  };
  const initialize = async () => {
    try {
      const savedIds = await deviceStorage.get<string[]>("installed-provider-ids");
      const installed = savedIds ?? providerCatalog.map(provider => provider.id);
      for (const id of installed) {
        try {
          const factory = providerFactories[id];
          if (factory && !registry.get(id) && (id !== "tmdb-movies" || tmdbKey.trim())) registry.register(factory());
        } catch (error) { console.warn("Built-in provider skipped", id, error); }
      }
      if (!savedIds) await deviceStorage.set("installed-provider-ids", installed.filter(id => id !== "tmdb-movies" || tmdbKey.trim()));
      const saved = await deviceStorage.get<JsonProviderConfig[]>("custom-providers") ?? [];
      const loaded: string[] = [];
      for (const config of saved) {
        try { registry.register(new HttpJsonProvider(config)); loaded.push(config.id); }
        catch (error) { console.warn("Saved provider skipped", error); }
      }
      setCustomProviderIds(loaded);
    } catch (error) { console.warn("Could not restore providers", error); }
    await Promise.all([loadHome(), refreshSavedData()]);
  };
  void initialize();
  const sections = ["Inicio", "Buscar", "Favoritos", "Historial", "Extensiones", "Ajustes"];
  return (
    <KeyHandler keys={playing() || selectedMedia() || activeSection() !== "Inicio" ? ["back"] : []} gainFocus onKeyEvent={({key,press})=>{
      if (!press || key !== "back") return;
      if (playing()) { setPlaying(undefined); playback.reset(); setPlaybackState("idle"); return; }
      if (selectedMedia()) { setSelectedMedia(undefined); setEpisodes([]); setSources([]); setMessage(""); return; }
      if (activeSection() !== "Inicio") { setActiveSection("Inicio"); void loadHome(); return; }
    }}>
    <group>
      <rectangle color="0x101014FF" width={1920} height={1080} />
      {playing() ? (
        <group>
          {PlayerScreen({ source: playing()!, title: selectedMedia()?.title ?? "CloudStream",
            onState: state => { playback.onNativeState(state); setPlaybackState(state); },
            onPosition: seconds => playback.onPosition(seconds, playback.state.durationSeconds),
            onDuration: seconds => playback.onPosition(playback.state.positionSeconds, seconds),
            onError: error => { playback.onNativeError(error); setPlaybackState("error"); setMessage(error); },
          })}
          <button text="Volver" translation={[80,60]} onButtonSelected={() => { setPlaying(undefined); playback.reset(); setPlaybackState("idle"); }} />
        </group>
      ) : (
        <group>
          <label color="0xFFFFFFFF" translation={[90,48]} text="CloudStream" width={600} height={76} />
          <label color="0x9D9DA8FF" translation={[92,124]} text="ROKU EDITION" width={350} height={32} />
          <FocusableGroup>
          {sections.map((section,index)=>(
            <Focusable id={`nav-item-${index}`} hasPreferredFocus={index===0}
              nextFocusUp={index>0?`nav-item-${index-1}`:""}
              nextFocusDown={index<sections.length-1?`nav-item-${index+1}`:""}
              nextFocusRight={selectedMedia()?"detail-content":section==="Buscar"?"search-content":section==="Favoritos"?"favorites-content":section==="Historial"?"history-content":section==="Extensiones"?"extensions-content":section==="Ajustes"?"settings-content":"home-categories"}>
              <button translation={[70,190+index*82]} text={section} onButtonSelected={()=>{
                setActiveSection(section); setSelectedMedia(undefined);
                if(section==="Inicio")void loadHome();
                else if(section==="Buscar"){setSearchResults([]);setMessage("Busca películas, series o anime.");}
                else if(section==="Favoritos")setMessage(storageReady()?"Tus títulos guardados.":"Cargando favoritos...");
                else if(section==="Historial")setMessage(storageReady()?"Tus títulos vistos recientemente.":"Cargando historial...");
                else if(section==="Extensiones")setMessage("Catálogo de extensiones compatibles con Roku.");
                else setMessage("Idioma de interfaz: español · Reproductor nativo Roku.");
              }}/>
            </Focusable>
          ))}
          {selectedMedia() ? (
            <Focusable id="detail-content" nextFocusUp="nav-main">
            <group translation={[430,300]}>
              <label color="0xFFFFFFFF" text={selectedMedia()!.title} width={1600} height={70}/>
              <label color="0xBDBDC7FF" text={`${selectedMedia()!.year??"Año desconocido"} · ${selectedMedia()!.type.toUpperCase()} · ${selectedMedia()!.rating? "★ "+selectedMedia()!.rating:"Sin puntuación"} · ${selectedMedia()!.language??"Idioma no indicado"}`} width={1600} height={44}/>
              <label color="0xBDBDC7FF" translation={[0,52]} text={selectedMedia()!.overview??"Sin descripción disponible."} width={1600} height={100}/>
              <button translation={[0,112]} text={favorites().some(saved => saved.id === selectedMedia()!.id)?"★ Quitar de favoritos":"☆ Añadir a favoritos"} onButtonSelected={()=>void toggleFavorite(selectedMedia()!)}/>
              {episodes().slice(0,8).map((episode,index)=><button translation={[(index%4)*390,235+Math.floor(index/4)*80]} text={episode.title} onButtonSelected={()=>void loadEpisodeSources(episode)}/>)}
              {sources().map((source,index)=><button translation={[(index%4)*390,415+Math.floor(index/4)*75]} text={source.label} onButtonSelected={()=>startPlayback(source)}/>)}
              <label color="0xBDBDC7FF" translation={[0,570]} text={busy()?"Cargando...":message()} width={1600} height={70}/>
              <button translation={[0,670]} text="Atrás al catálogo" onButtonSelected={()=>{setSelectedMedia(undefined);setEpisodes([]);setSources([]);setMessage("");}}/>
            </group>
            </Focusable>
          ) : activeSection()==="Buscar" ? (
            <Focusable id="search-content" nextFocusUp="nav-main">
            <group translation={[430,300]}>
              <label color="0xFFFFFFFF" text="Buscar contenido" width={1500} height={66}/>
              <VoiceTextEditBox translation={[0,90]} text={searchQuery()} active={true} hintText="Película, serie o anime" maxTextLength={100} voiceEnabled={false} voiceTextBoxWidth={1050} cursorPosition={searchQuery().length} clearOnDownKey={false} secureMode={false} textColor="0xFFFFFFFF" hintTextColor="0x888888FF" backgroundUri="" leadingEllipsis={false} onText={setSearchQuery}/>
              <button translation={[1100,90]} text="Buscar" onButtonSelected={()=>void runSearch()}/>
              <label translation={[0,170]} color="0xBDBDC7FF" text={busy()?"Buscando...":message()} width={1600} height={70}/>
              <ButtonGroup buttons={searchResults().slice(0,12).map(item=>item.title)} onButtonSelected={(index:number)=>{const item=searchResults()[index];if(item)void openMedia(item);}} />
            </group>
            </Focusable>
          ) : activeSection()==="Favoritos" ? (
            <Focusable id="favorites-content" nextFocusUp="nav-main">
            <group translation={[90,300]}>
              <label color="0xFFFFFFFF" text="Favoritos" width={1500} height={66}/>
              <label color="0xBDBDC7FF" translation={[0,70]} text={storageReady()?`${favoriteItems().length} títulos guardados`:"Cargando almacenamiento..."} width={1500} height={50}/>
              <ButtonGroup buttons={favoriteItems().slice(0,12).map(item=>item.title)} onButtonSelected={(index:number)=>{const item=favoriteItems()[index];if(item)void openMedia(item);}} />
              {storageReady()&&favoriteItems().length===0?<label color="0xBDBDC7FF" translation={[0,150]} text="Aún no tienes favoritos. Abre una ficha y pulsa Añadir a favoritos." width={1500} height={70}/>:null}
            </group>
            </Focusable>
          ) : activeSection()==="Historial" ? (
            <Focusable id="history-content" nextFocusUp="nav-main">
            <group translation={[90,300]}>
              <label color="0xFFFFFFFF" text="Vistos recientemente" width={1500} height={66}/>
              <label color="0xBDBDC7FF" translation={[0,70]} text={storageReady()?`${history().length} títulos en el historial`:"Cargando historial..."} width={1500} height={50}/>
              <ButtonGroup buttons={historyItems().slice(0,12).map(item=>item.title)} onButtonSelected={(index:number)=>{const item=historyItems()[index];if(item)void openMedia(item);}} />
              {storageReady()&&history().length===0?<label color="0xBDBDC7FF" translation={[0,150]} text="Todavía no has abierto ningún título." width={1500} height={70}/>:null}
            </group>
            </Focusable>
          ) : activeSection()==="Extensiones" ? (
            <Focusable id="extensions-content" nextFocusUp="nav-item-4">
            <group translation={[430,285]}>
              <label color="0xFFFFFFFF" text="Catálogo de extensiones Roku" width={1500} height={66}/>
              <label color="0xBDBDC7FF" translation={[0,65]} text="Instala o desinstala integraciones compatibles con este dispositivo." width={1600} height={50}/>
              {providerCatalog.map((provider,index)=>(
                <group translation={[0,130+index*142]}>
                  <label color="0xFFFFFFFF" text={provider.name} width={620} height={42}/>
                  <label color="0xAFAFBAFF" translation={[0,42]} text={provider.detail} width={900} height={55}/>
                  <button translation={[1040,10]} text={registry.get(provider.id)?"Desinstalar":"Instalar"} onButtonSelected={async()=>{
                    if(registry.get(provider.id)) registry.unregister(provider.id);
                    else if(providerFactories[provider.id]) {
                      try { registry.register(providerFactories[provider.id]()); }
                      catch(error) { setMessage(error instanceof Error?error.message:"No se pudo instalar la extensión."); return; }
                    }
                    const ids=providerCatalog.filter(item=>registry.get(item.id)).map(item=>item.id);
                    await deviceStorage.set("installed-provider-ids",ids);
                    setMessage(registry.get(provider.id)?"Instalada: "+provider.name:"Desinstalada: "+provider.name);
                  }}/>
                </group>
              ))}
              <label color="0xBDBDC7FF" translation={[0,850]} text="Nota: estas integraciones Roku vienen incluidas en la app y se activan desde aquí. Los paquetes Android .cs3/DEX no se pueden instalar en Roku." width={1650} height={90}/>
              <label color="0xFFFFFFFF" translation={[0,950]} text="Añadir una API propia (JSON)" width={1500} height={44}/>
              <VoiceTextEditBox translation={[0,1000]} text={providerManifestText()} active={true} hintText='Manifiesto JSON de una API autorizada' maxTextLength={3000} voiceEnabled={false} voiceTextBoxWidth={1120} cursorPosition={providerManifestText().length} clearOnDownKey={false} secureMode={false} textColor="0xFFFFFFFF" hintTextColor="0x888888FF" backgroundUri="" leadingEllipsis={false} onText={setProviderManifestText}/>
              <button translation={[1160,1000]} text="Añadir" onButtonSelected={async()=>{
                try {
                  const config=JSON.parse(providerManifestText()) as JsonProviderConfig;
                  registry.register(new HttpJsonProvider(config));
                  const saved=await deviceStorage.get<JsonProviderConfig[]>("custom-providers")??[];
                  await deviceStorage.set("custom-providers",[...saved.filter(item=>item.id!==config.id),config]);
                  setCustomProviderIds([...customProviderIds(),config.id]); setProviderManifestText("");
                  setMessage("API añadida: "+config.name);
                } catch(error) { setMessage(error instanceof Error?error.message:"JSON inválido o proveedor duplicado."); }
              }}/>
            </group>
            </Focusable>
          ) : activeSection()==="Ajustes" ? (
            <Focusable id="settings-content" nextFocusUp="nav-main">
            <group translation={[90,300]}>
              <label color="0xFFFFFFFF" text="Ajustes" width={1500} height={66}/>
              <label color="0xBDBDC7FF" text="Idioma: Español · Subtítulos: sistema Roku · Reproducción: nativa." width={1600} height={70}/>
              <label color="0x85858FFF" translation={[0,90]} text={`Proveedores activos: ${registry.list().map(p=>p.name).join(", ")}`} width={1700} height={70}/>
              <label color="0x85858FFF" translation={[0,170]} text={tmdbKey?"Catálogo de películas TMDB activado.":"Películas: añade tu clave API de TMDB en roku/src/config/catalog.json y vuelve a compilar."} width={1700} height={80}/>
            </group>
            </Focusable>
          ) : (
            <group translation={[430,180]}>
              <Focusable id="home-categories" nextFocusUp="nav-item-0" nextFocusDown="home-card-0-0">
                <ButtonGroup buttons={categories.map(item=>item.label)} onButtonSelected={(index:number)=>setCategory(categories[index]?.type??"all")} />
              </Focusable>
              <label color="0xBDBDC7FF" translation={[0,58]} text={busy()?"Actualizando catálogo...":message()} width={1400} height={48}/>
              {visibleRows().slice(0,2).map((row,rowIndex)=>(
                <group translation={[0,110+rowIndex*360]}>
                  <label color="0xFFFFFFFF" text={row.title} width={1450} height={48}/>
                  {row.items.slice(0,4).map((item,itemIndex)=>(
                    <group translation={[itemIndex*290,58]}>
                      <rectangle color="0x25252EFF" width={190} height={230}/>
                      <poster width={190} height={230} loadDisplayMode="scaleToFit" uri={item.posterUrl??""}/>
                      <label color="0xFFFFFFFF" translation={[0,236]} text={item.title.length>25?item.title.slice(0,22)+"...":item.title} width={210} height={48}/>
                      <Focusable id={`home-card-${rowIndex}-${itemIndex}`}
                        nextFocusUp={rowIndex===0?"home-categories":`home-card-0-${itemIndex}`}
                        nextFocusDown={rowIndex===0?`home-card-1-${itemIndex}`:""}
                        nextFocusLeft={itemIndex>0?`home-card-${rowIndex}-${itemIndex-1}`:""}
                        nextFocusRight={itemIndex<3?`home-card-${rowIndex}-${itemIndex+1}`:""}>
                        <button translation={[0,280]} text="Ver detalles" onButtonSelected={()=>void openMedia(item)}/>
                      </Focusable>
                    </group>
                  ))}
                </group>
              ))}
              {!busy()&&visibleRows().length===0?<label color="0xBDBDC7FF" translation={[0,160]} text="No hay títulos para esta categoría." width={1500} height={70}/>:null}
            </group>
          )}
          <label color="0x85858FFF" translation={[90,1010]} text={`Estado del reproductor: ${playbackState()}`} width={1000} height={36}/>
          </FocusableGroup>
        </group>
      )}
    </group>
    </KeyHandler>
  );
};
export default defineAnchorNode(CloudStreamAppDescriptor, CloudStreamApp);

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
  const [homeRowPage, setHomeRowPage] = createSignal(0);
  const [homeColumnPage, setHomeColumnPage] = createSignal(0);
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
      setHomeRowPage(0);
      setHomeColumnPage(0);
      setMessage(result.length ? "" : "No se pudo obtener contenido. Revisa la conexión de red.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo cargar el catálogo."); }
    finally { setBusy(false); }
  };
  const visibleRows = () => rows().map(row => ({
    ...row, items: category() === "all" ? row.items : row.items.filter(item => item.type === category()),
  })).filter(row => row.items.length > 0);
  const homeRowPageCount = () => Math.max(1, Math.ceil(visibleRows().length / 2));
  const homeColumnPageCount = () => Math.max(1, Math.ceil(Math.max(0, ...visibleRows().map(row => row.items.length)) / 4));
  const homePageRows = () => visibleRows().slice(homeRowPage()*2,homeRowPage()*2+2)
    .map(row => ({ ...row, items: row.items.slice(homeColumnPage()*4,homeColumnPage()*4+4) }))
    .filter(row => row.items.length > 0);
  const homeCardUpTarget = (rowIndex: number, itemIndex: number) => rowIndex === 0
    ? "home-categories"
    : "home-card-0-" + Math.min(itemIndex, Math.max(0, homePageRows()[0]?.items.length - 1));
  const homeCardDownTarget = (rowIndex: number, itemIndex: number) => rowIndex === 0 && homePageRows().length > 1
    ? "home-card-1-" + Math.min(itemIndex, homePageRows()[1].items.length - 1)
    : "home-prev-row";
  const homeLastCardTarget = () => {
    const pageRows = homePageRows();
    const lastRow = pageRows.length - 1;
    return lastRow >= 0 ? "home-card-" + lastRow + "-" + (pageRows[lastRow].items.length - 1) : "home-categories";
  };
  const openMedia = async (item: MediaCard) => {
    setSelectedMedia(item); setEpisodes([]); setSources([]); setPlaying(undefined);
    try { await repository.addHistory(item); setHistory(await repository.getHistory()); } catch (error) { console.warn("Could not save watch history", error); }
    setBusy(true); setMessage("Cargando información...");
    const provider = item.providerId ? registry.get(item.providerId) : undefined;
    if (!provider) { setMessage("No se encontró el proveedor de este título."); setBusy(false); return; }
    try {
      const [episodeList, ownSources] = await Promise.all([
        provider.getEpisodes(item.id).catch(() => []),
        provider.getPlaybackSources(item.id).catch(() => []),
      ]);

      // TMDB/TVmaze/Kitsu are metadata catalogs, not video hosts. For a movie
      // discovered there, look for an exact-title public item in Internet Archive.
      // Never guess a stream URL or silently substitute a similarly named title.
      let archiveSources: PlaybackSource[] = [];
      if (item.providerId !== "internet-archive") {
        const archive = registry.get("internet-archive");
        if (archive) {
          try {
            const normalizeTitle = (value: string) => value.toLowerCase()
              .normalize("NFD").replace(/[\\u0300-\\u036f]/g, "")
              .replace(/[^a-z0-9]+/g, " ").trim();
            const target = normalizeTitle(item.title);
            const candidates = await archive.search(item.title);
            const exact = candidates.find(candidate => normalizeTitle(candidate.title) === target);
            if (exact) {
              archiveSources = await archive.getPlaybackSources(exact.id);
              archiveSources = archiveSources.map(source => ({
                ...source,
                id: `archive-match:${source.id}`,
                label: `Internet Archive · ${source.label}`,
              }));
            }
          } catch (error) {
            console.warn("Internet Archive title match failed", error);
          }
        }
      }
      const sourceList = [...ownSources, ...archiveSources];
      setEpisodes(episodeList); setSources(sourceList);
      if (sourceList.length) setMessage("Fuente compatible encontrada. Selecciona una fuente para reproducir.");
      else if (episodeList.length) setMessage("Ficha y episodios disponibles, pero este catálogo no ofrece vídeo. No se encontró una coincidencia exacta reproducible en Internet Archive.");
      else setMessage("Solo hay información del título. No se encontró una fuente de vídeo autorizada y compatible.");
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
    const query = searchQuery().trim();
    if (!query) { setSearchResults([]); setMessage("Escribe un título y pulsa Buscar."); return; }
    setBusy(true); setSearchResults([]); setMessage("Buscando en todos los catálogos activos...");
    try {
      const result = await registry.search(query);
      const unique = new Map<string, MediaCard>();
      for (const item of result) {
        const key = `${item.providerId ?? "unknown"}:${item.id}`;
        if (!unique.has(key)) unique.set(key, item);
      }
      const found = [...unique.values()];
      setSearchResults(found);
      const failures = registry.getSearchErrors();
      setMessage(found.length
        ? `${found.length} resultados encontrados${failures.length ? ` · ${failures.length} catálogos no respondieron` : ""}.`
        : failures.length
          ? `Ningún catálogo respondió. Error: ${failures.slice(0, 2).join(" · ")}`
          : "No se encontraron resultados. Prueba con otro título.");
    } catch (error) {
      setSearchResults([]);
      setMessage(error instanceof Error ? error.message : "No se pudo completar la búsqueda.");
    } finally { setBusy(false); }
  };
  const startPlayback = (source: PlaybackSource) => {
    playback.load(source);
    if (playback.state.status === "error") { setMessage(playback.state.error ?? "Fuente no compatible."); return; }
    setPlaying(source); setPlaybackState("loading"); setMessage("");
  };
  const initialize = async () => {
    try {
      const savedIds = await deviceStorage.get<string[]>("installed-provider-ids");
      const installed = savedIds && savedIds.length > 0 ? savedIds : providerCatalog.map(provider => provider.id);
      for (const id of installed) {
        try {
          const factory = providerFactories[id];
          if (factory && !registry.get(id) && (id !== "tmdb-movies" || tmdbKey.trim())) registry.register(factory());
        } catch (error) { console.warn("Built-in provider skipped", id, error); }
      }
      if (!savedIds || savedIds.length === 0) await deviceStorage.set("installed-provider-ids", installed.filter(id => id !== "tmdb-movies" || tmdbKey.trim()));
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
            onExit: () => { setPlaying(undefined); playback.reset(); setPlaybackState("idle"); },
            onState: state => { playback.onNativeState(state); setPlaybackState(state); },
            onPosition: seconds => playback.onPosition(seconds, playback.state.durationSeconds),
            onDuration: seconds => playback.onPosition(playback.state.positionSeconds, seconds),
            onError: error => { playback.onNativeError(error); setPlaybackState("error"); setMessage(error); },
          })}

        </group>
      ) : (
        <group>
          <label color="0xFFFFFFFF" translation={[90,48]} text="CloudStream" width={600} height={76} />
          <label color="0x9D9DA8FF" translation={[92,124]} text="ROKU EDITION" width={350} height={32} />
          <FocusableGroup>
          {sections.map((section,index)=>(
            <Focusable hasPreferredFocus={index===0}
              nextFocusUp={index>0?`nav-item-${index-1}`:""}
              nextFocusDown={index<sections.length-1?`nav-item-${index+1}`:""}
              nextFocusRight={selectedMedia()?"detail-content":section==="Buscar"?"search-content":section==="Favoritos"?"favorites-content":section==="Historial"?"history-content":section==="Extensiones"?"extensions-content":section==="Ajustes"?"settings-content":"home-categories"}>
              <button id={`nav-item-${index}`} translation={[70,190+index*82]} text={section} onButtonSelected={()=>{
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
            <Focusable nextFocusUp="nav-item-0">
            <group translation={[430,190]}>
              <label color="0xFFFFFFFF" text={selectedMedia()!.title} width={1600} height={70}/>
              <label color="0xBDBDC7FF" translation={[0,76]} text={`${selectedMedia()!.year??"Año desconocido"} · ${selectedMedia()!.type.toUpperCase()} · ${selectedMedia()!.rating? "★ "+selectedMedia()!.rating:"Sin puntuación"} · ${selectedMedia()!.language??"Idioma no indicado"}`} width={1600} height={44}/>
              <label color="0xBDBDC7FF" translation={[0,126]} text={selectedMedia()!.overview??"Sin descripción disponible."} width={1600} height={100}/>
              <Focusable nextFocusUp="nav-item-0" nextFocusDown={episodes().length?"detail-episode-0":sources().length?"detail-source-0":"detail-back"}>
                <button id="detail-content" translation={[0,246]} text={favorites().some(saved => saved.id === selectedMedia()!.id)?"★ Quitar de favoritos":"☆ Añadir a favoritos"} onButtonSelected={()=>void toggleFavorite(selectedMedia()!)}/>
              </Focusable>
              {episodes().slice(0,8).map((episode,index)=>(
                <Focusable
                  nextFocusUp="detail-content"
                  nextFocusDown={sources().length?("detail-source-"+Math.min(index,Math.min(sources().length,8)-1)):"detail-back"}
                  nextFocusLeft={index%4>0?("detail-episode-"+(index-1)):""}
                  nextFocusRight={index%4<3&&index<7?("detail-episode-"+(index+1)):""}>
                  <button id={"detail-episode-"+index} translation={[(index%4)*390,330+Math.floor(index/4)*70]} text={episode.title} onButtonSelected={()=>void loadEpisodeSources(episode)}/>
                </Focusable>
              ))}
              {sources().slice(0,8).map((source,index)=>(
                <Focusable
                  nextFocusUp={episodes().length?("detail-episode-"+Math.min(index,Math.min(episodes().length,8)-1)):"detail-content"}
                  nextFocusDown="detail-back"
                  nextFocusLeft={index%4>0?("detail-source-"+(index-1)):""}
                  nextFocusRight={index%4<3&&index<7?("detail-source-"+(index+1)):""}>
                  <button id={"detail-source-"+index} translation={[(index%4)*390,(episodes().length?500:330)+Math.floor(index/4)*70]} text={source.label} onButtonSelected={()=>startPlayback(source)}/>
                </Focusable>
              ))}
              {episodes().length>8?<label color="0x85858FFF" translation={[0,470]} text={"Mostrando 8 de "+episodes().length+" episodios."} width={900} height={34}/>:null}
              {sources().length>8?<label color="0x85858FFF" translation={[0,(episodes().length?640:470)]} text={"Mostrando 8 de "+sources().length+" fuentes compatibles."} width={900} height={34}/>:null}
              <label color="0xBDBDC7FF" translation={[0,(episodes().length?660:490)+Math.ceil(Math.min(sources().length,8)/4)*70]} text={busy()?"Cargando...":message()} width={1600} height={70}/>
              <Focusable nextFocusUp={sources().length?"detail-source-0":episodes().length?"detail-episode-0":"detail-content"}>
                <button id="detail-back" translation={[0,(episodes().length?750:580)+Math.ceil(Math.min(sources().length,8)/4)*70]} text="Atrás al catálogo" onButtonSelected={()=>{setSelectedMedia(undefined);setEpisodes([]);setSources([]);setMessage("");}}/>
              </Focusable>
            </group>
            </Focusable>
          ) : activeSection()==="Buscar" ? (
            <Focusable nextFocusUp="nav-item-1" nextFocusDown="search-content">
            <group translation={[430,250]}>
              <label color="0xFFFFFFFF" text="Buscar películas, series y anime" width={1500} height={66}/>
              <Focusable nextFocusRight="search-button" nextFocusDown="search-results" nextFocusUp="nav-item-1">
                <VoiceTextEditBox id="search-content" translation={[0,90]} text={searchQuery()} active={true} hintText="Escribe el título con el control remoto" maxTextLength={100} voiceEnabled={false} voiceTextBoxWidth={1050} cursorPosition={searchQuery().length} clearOnDownKey={false} secureMode={false} textColor="0xFFFFFFFF" hintTextColor="0x888888FF" backgroundUri="" leadingEllipsis={false} onText={value=>{setSearchQuery(value);}}/>
              </Focusable>
              <Focusable nextFocusLeft="search-content" nextFocusDown="search-results" nextFocusUp="search-content">
                <button id="search-button" translation={[1100,90]} text="Buscar" onButtonSelected={()=>void runSearch()}/>
              </Focusable>
              <label translation={[0,170]} color="0xBDBDC7FF" text={busy()?"Buscando...":message()} width={1600} height={70}/>
              <Focusable nextFocusUp="search-button">
                <ButtonGroup id="search-results" translation={[0,260]} buttons={searchResults().slice(0,18).map(item=>item.title)} onButtonSelected={(index:number)=>{const item=searchResults()[index];if(item)void openMedia(item);}} />
              </Focusable>
              {searchResults().length>18?<label color="0x85858FFF" translation={[0,900]} text="Mostrando los primeros 18 resultados. Afina la búsqueda para encontrar otros títulos." width={1500} height={50}/>:null}
            </group>
            </Focusable>
          ) : activeSection()==="Favoritos" ? (
            <Focusable nextFocusUp="nav-item-2">
            <group translation={[430,300]}>
              <label color="0xFFFFFFFF" text="Favoritos" width={1500} height={66}/>
              <label color="0xBDBDC7FF" translation={[0,70]} text={storageReady()?`${favoriteItems().length} títulos guardados`:"Cargando almacenamiento..."} width={1500} height={50}/>
              <Focusable nextFocusDown="nav-item-0"><ButtonGroup id="favorites-content" translation={[0,150]} buttons={favoriteItems().slice(0,12).map(item=>item.title)} onButtonSelected={(index:number)=>{const item=favoriteItems()[index];if(item)void openMedia(item);}} /></Focusable>
              {storageReady()&&favoriteItems().length===0?<label color="0xBDBDC7FF" translation={[0,150]} text="Aún no tienes favoritos. Abre una ficha y pulsa Añadir a favoritos." width={1500} height={70}/>:null}
            </group>
            </Focusable>
          ) : activeSection()==="Historial" ? (
            <Focusable nextFocusUp="nav-item-3">
            <group translation={[430,300]}>
              <label color="0xFFFFFFFF" text="Vistos recientemente" width={1500} height={66}/>
              <label color="0xBDBDC7FF" translation={[0,70]} text={storageReady()?`${history().length} títulos en el historial`:"Cargando historial..."} width={1500} height={50}/>
              <Focusable nextFocusDown="nav-item-0"><ButtonGroup id="history-content" translation={[0,150]} buttons={historyItems().slice(0,12).map(item=>item.title)} onButtonSelected={(index:number)=>{const item=historyItems()[index];if(item)void openMedia(item);}} /></Focusable>
              {storageReady()&&history().length===0?<label color="0xBDBDC7FF" translation={[0,150]} text="Todavía no has abierto ningún título." width={1500} height={70}/>:null}
            </group>
            </Focusable>
          ) : activeSection()==="Extensiones" ? (
            <Focusable nextFocusUp="nav-item-4">
            <group translation={[430,285]}>
              <label color="0xFFFFFFFF" text="Catálogo de extensiones Roku" width={1500} height={66}/>
              <label color="0xBDBDC7FF" translation={[0,65]} text="Instala o desinstala integraciones compatibles con este dispositivo." width={1600} height={50}/>
              {providerCatalog.map((provider,index)=>(
                <group translation={[0,130+index*142]}>
                  <label color="0xFFFFFFFF" text={provider.name} width={620} height={42}/>
                  <label color="0xAFAFBAFF" translation={[0,42]} text={provider.detail} width={900} height={55}/>
                  <Focusable><button id={index===0?"extensions-content":`extension-${index}`} translation={[1040,10]} text={registry.get(provider.id)?"Desinstalar":"Instalar"} onButtonSelected={async()=>{
                    if(registry.get(provider.id)) registry.unregister(provider.id);
                    else if(providerFactories[provider.id]) {
                      try { registry.register(providerFactories[provider.id]()); }
                      catch(error) { setMessage(error instanceof Error?error.message:"No se pudo instalar la extensión."); return; }
                    }
                    const ids=providerCatalog.filter(item=>registry.get(item.id)).map(item=>item.id);
                    await deviceStorage.set("installed-provider-ids",ids);
                    setMessage(registry.get(provider.id)?"Instalada: "+provider.name:"Desinstalada: "+provider.name);
                  }}/></Focusable>
                </group>
              ))}
              <label color="0xBDBDC7FF" translation={[0,850]} text="Estas integraciones se activan dentro de la app. Los paquetes Android .cs3/DEX no son compatibles con Roku." width={1650} height={90}/>
            </group>
            </Focusable>
          ) : activeSection()==="Ajustes" ? (
            <Focusable nextFocusUp="nav-item-5">
            <group translation={[430,300]}>
              <label color="0xFFFFFFFF" text="Ajustes" width={1500} height={66}/>
              <label color="0xBDBDC7FF" translation={[0,80]} text="Idioma: Español · Subtítulos: sistema Roku · Reproducción: nativa." width={1600} height={70}/>
              <label color="0x85858FFF" translation={[0,170]} text={`Proveedores activos: ${registry.list().map(p=>p.name).join(", ")}`} width={1700} height={70}/>
              <label color="0x85858FFF" translation={[0,260]} text={tmdbKey?"Catálogo de películas TMDB activado.":"Películas: añade tu clave API de TMDB en roku/src/config/catalog.json y vuelve a compilar."} width={1700} height={80}/>
              <Focusable><button id="settings-content" translation={[0,370]} text="Volver al inicio" onButtonSelected={()=>{setActiveSection("Inicio");void loadHome();}}/></Focusable>
            </group>
            </Focusable>
          ) : (
            <group translation={[430,180]}>
              <Focusable nextFocusUp="nav-item-0" nextFocusDown="home-card-0-0">
                <ButtonRow id="home-categories" buttons={categories.map(item=>item.label)} onButtonSelected={(index:number)=>{setCategory(categories[index]?.type??"all");setHomeRowPage(0);setHomeColumnPage(0);}} />
              </Focusable>
              <label color="0xBDBDC7FF" translation={[0,70]} text={busy()?"Actualizando catálogo...":message()} width={1400} height={48}/>
              {homePageRows().map((row,rowIndex)=>(
                <group translation={[0,130+rowIndex*300]}>
                  <label color="0xFFFFFFFF" text={row.title} width={1450} height={48}/>
                  {row.items.map((item,itemIndex)=>(
                    <group translation={[itemIndex*250,58]}>
                      <rectangle color="0x25252EFF" width={170} height={210}/>
                      <poster width={170} height={210} loadDisplayMode="scaleToFit" uri={item.posterUrl??""}/>
                      <label color="0xFFFFFFFF" translation={[0,216]} text={item.title.length>25?item.title.slice(0,22)+"...":item.title} width={190} height={48}/>
                      <Focusable
                        nextFocusUp={homeCardUpTarget(rowIndex,itemIndex)}
                        nextFocusDown={homeCardDownTarget(rowIndex,itemIndex)}
                        nextFocusLeft={itemIndex>0?`home-card-${rowIndex}-${itemIndex-1}`:""}
                        nextFocusRight={itemIndex<3?`home-card-${rowIndex}-${itemIndex+1}`:""}>
                        <button id={`home-card-${rowIndex}-${itemIndex}`} translation={[0,260]} text="Ver detalles" onButtonSelected={()=>void openMedia(item)}/>
                      </Focusable>
                    </group>
                  ))}
                </group>
              ))}
              <group translation={[0,800]}>
                <Focusable nextFocusRight="home-next-row" nextFocusUp={homeLastCardTarget()}><button id="home-prev-row" text="Filas anteriores" onButtonSelected={()=>{setHomeRowPage(Math.max(0,homeRowPage()-1));setHomeColumnPage(0);}}/></Focusable>
                <Focusable nextFocusLeft="home-prev-row" nextFocusUp={homeLastCardTarget()}><button id="home-next-row" text="Filas siguientes" onButtonSelected={()=>{setHomeRowPage(Math.min(homeRowPageCount()-1,homeRowPage()+1));setHomeColumnPage(0);}}/></Focusable>
                <Focusable nextFocusRight="home-next-col" nextFocusUp={homeLastCardTarget()}><button id="home-prev-col" translation={[440,0]} text="Títulos anteriores" onButtonSelected={()=>setHomeColumnPage(Math.max(0,homeColumnPage()-1))}/></Focusable>
                <Focusable nextFocusLeft="home-prev-col" nextFocusUp={homeLastCardTarget()}><button id="home-next-col" translation={[440,0]} text="Más títulos" onButtonSelected={()=>setHomeColumnPage(Math.min(homeColumnPageCount()-1,homeColumnPage()+1))}/></Focusable>
              </group>
              <label color="0x85858FFF" translation={[0,865]} text={`Página de filas ${homeRowPage()+1}/${homeRowPageCount()} · Títulos ${homeColumnPage()+1}/${homeColumnPageCount()}`} width={1200} height={36}/>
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

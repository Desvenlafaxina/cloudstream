import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy } from "@roku-sdk/flex-grid";
import { createFocusHighlightPlugin } from "@roku-sdk/flex-grid/focus-highlight";
import { createSignal, onMount } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import type { MediaCard } from "../domain/media";
import { catalogProviders, ensureImportedProvidersLoaded } from "../services/catalog-service";
import { PosterCard } from "../components/PosterCard";
import { FocusActionButton } from "../components/FocusActionButton";

export interface HomeScreenProps { gridFocusId: object; restoreRow: number; restoreColumn: number; onOpen: (item: DemoTitle, row: number, column: number) => void; }
const accents = ["0x202020FF", "0x303030FF", "0x252525FF", "0x353535FF", "0x282828FF"];
let cachedCatalogRows: DemoTitle[][] | null = null;
let cachedProviderKey: string | null = null;
function toTitle(item: MediaCard, index: number, rowTitle: string): DemoTitle {
  const kind = item.type === "movie" ? "Película" : item.type === "series" ? "Serie" : item.type === "anime" ? "Anime" : "Vídeo";
  return { ...item, subtitle: [kind, item.year ? String(item.year) : ""].filter(Boolean).join(" · "), accent: accents[index % accents.length], rowTitle };
}
export function HomeScreen(props: HomeScreenProps) {
  const [status, setStatus] = createSignal("Conectando con los catálogos...");
  const [count, setCount] = createSignal(0);
  const [featured, setFeatured] = createSignal<DemoTitle | undefined>(undefined);
  const [allTitles, setAllTitles] = createSignal<DemoTitle[]>([]);
  const [activeCategory, setActiveCategory] = createSignal("Inicio");
  const [loading, setLoading] = createSignal(false);
  const grid = createFlexGrid<DemoTitle>({
    numRows: 1, numCols: 30, cellSize: [224, 336], cellSpacing: [30, 30], translation: [0, 548], width: 1370, height: 430,
    focusId: props.gridFocusId, declineUnhandledNavigation: true,
    initialFocus: [0, Math.max(0, Math.min(29, props.restoreColumn))],
    focus: { horizontal: { strategy: fixedFocusStrategy, options: { focusOffset: 12 } }, vertical: { strategy: floatingFocusYStrategy, options: { focusOffset: 10 } } },
    getCellComponent: () => PosterCard, plugins: [createFocusHighlightPlugin({ visible: () => true, renderNode: false })],
    onItemSelected: (row, column, item) => { if (!item) return false; props.onOpen(item, row, column); return true; },
  });
  const applyCategory = (category: string) => {
    setActiveCategory(category);
    let filtered = allTitles();
    if (category === "Películas") filtered = filtered.filter(item => item.type === "movie");
    else if (category === "Series") filtered = filtered.filter(item => item.type === "series");
    else if (category === "Anime") filtered = filtered.filter(item => item.type === "anime" || item.providerId === "animeav" || item.providerId === "kitsu");
    else if (category === "AnimeAV") filtered = filtered.filter(item => item.providerId === "animeav");
    else if (category === "GnulaHD") filtered = filtered.filter(item => item.providerId === "gnulahd");
    else if (category === "FlixLatam") filtered = filtered.filter(item => item.providerId === "flixlatam");
    else if (category === "Destacados") filtered = filtered.slice(0, 12);
    else if (category === "Novedades") filtered = filtered.filter(item => item.year && item.year >= 2022);
    else if (category === "Más vistos") filtered = filtered.filter(item => Number(item.rating ?? 0) >= 7);
    grid.setNumRows(1); grid.updateRows(0, [filtered]); setCount(filtered.length); setFeatured(filtered[0]);
    setStatus(filtered.length ? category + " · " + filtered.length + " títulos" : category + " · No hay títulos en el catálogo cargado.");
  };
  const loadCatalog = async (force = false) => {
    if (loading()) return;
    setLoading(true);
    try {
      await ensureImportedProvidersLoaded();
      const providerKey = catalogProviders.list().map(provider => provider.id).sort().join("|");
      if (!force && cachedCatalogRows && cachedCatalogRows.length > 0 && cachedProviderKey === providerKey) {
        const titles = cachedCatalogRows.flat();
        setAllTitles(titles); grid.setNumRows(1); grid.updateRows(0, [titles]);
        setFeatured(titles[0]); setCount(titles.length);
        setStatus("Catálogo en caché · " + catalogProviders.getHomeDiagnostics().map(item => item.name + ": " + item.count).join(" | "));
        return;
      }
      setStatus("Consultando proveedores: " + catalogProviders.list().map(provider => provider.name).join(" · "));
      const providerRows = await catalogProviders.getHomeRows();
      const rows = providerRows.map(providerRow => providerRow.items.map((item, index) => toTitle(item, index, providerRow.title)));
      cachedCatalogRows = rows; cachedProviderKey = providerKey;
      const titles = rows.flat(); setAllTitles(titles);
      grid.setNumRows(1); grid.updateRows(0, [titles]); setFeatured(titles[0]); setCount(titles.length);
      const diagnostics = catalogProviders.getHomeDiagnostics().map(item => item.name + ": " + item.count + (item.error ? " (falló: " + item.error + ")" : "")).join(" · ");
      setStatus(titles.length ? titles.length + " títulos · " + diagnostics : "Catálogo vacío · " + diagnostics + " · Revisa conexión/API.");
      if (activeCategory() !== "Inicio") applyCategory(activeCategory());
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo cargar el catálogo.");
    } finally {
      setLoading(false);
    }
  };
  onMount(() => { void loadCatalog(); });
  const categories = [{label:"INICIO",value:"Inicio"},{label:"PELÍCULAS",value:"Películas"},{label:"SERIES",value:"Series"},{label:"ANIME",value:"Anime"},{label:"ANIMEAV",value:"AnimeAV"},{label:"GNULAHD",value:"GnulaHD"},{label:"FLIXLATAM",value:"FlixLatam"},{label:"DESTACADOS",value:"Destacados"},{label:"NOVEDADES",value:"Novedades"},{label:"MÁS VISTOS",value:"Más vistos"}];
  return <group>
    <rectangle width={48} height={48} color="0xE50914FF" effect={<effect borderRadius={15}/>} />
    <label translation={[9,7]} text="S" color="0xFFFFFFFF" width={30} height={34} font="font:LargeBoldSystemFont"/>
    <label translation={[60,0]} text="STREAMBOX" color="0xFFFFFFFF" width={1300} height={48} font="font:LargeBoldSystemFont"/>
    <label translation={[60,48]} text={count() ? count()+" títulos · "+activeCategory() : status()} color="0xA8A8A8FF" width={1300} height={34}/>
    <group translation={[0,86]}>
      <rectangle width={1370} height={30} color="0x171717FF" effect={<effect borderRadius={8}/>}/>
      <rectangle width={5} height={30} color="0xE50914FF" effect={<effect borderRadius={2}/>}/>
      <label translation={[18,3]} text="PELÍCULAS  ·  SERIES  ·  ANIME  ·  CORTOMETRAJES" color="0xE8DFEEFF" width={900} height={26}/>
      <label translation={[1030,3]} text="CATÁLOGOS" color="0xE50914FF" width={280} height={26}/>
    </group>
    {featured() ? <group translation={[0,128]}>
      <poster uri={featured()!.backdropUrl ?? featured()!.posterUrl ?? ""} width={1370} height={330} loadDisplayMode="scaleToFill" visible={!!(featured()!.backdropUrl || featured()!.posterUrl)}/>
      <rectangle width={1370} height={300} color="0x080808E8" effect={<effect borderRadius={22}/>}/>
      <rectangle translation={[0,300]} width={1370} height={30} color="0x202020FF"/>
      <label translation={[48,46]} text="DESTACADO" color="0xFF6666FF" width={600} height={32}/>
      <label translation={[48,94]} text={featured()!.title} color="0xFFFFFFFF" width={920} height={64} font="font:LargeBoldSystemFont"/>
      <label translation={[48,174]} text={(featured()!.overview ?? featured()!.subtitle).slice(0,150)} color="0xE0E0E0FF" width={900} height={72}/>
      <group translation={[48,250]}><FocusActionButton label="VER DETALLES" onSelect={() => props.onOpen(featured()!,0,0)} width={300}/></group>
      <poster uri={featured()!.posterUrl ?? ""} translation={[1060,24]} width={220} height={282} loadDisplayMode="scaleToFit" visible={!!featured()!.posterUrl}/>
    </group> : <group translation={[0,128]}>
      <rectangle width={1370} height={330} color="0x15151AFF" effect={<effect borderRadius={22}/>}/>
      <label translation={[48,52]} text="CATÁLOGO STREAMBOX" color="0xFFFFFFFF" width={1000} height={58} font="font:LargeBoldSystemFont"/>
      <label translation={[48,122]} text={status()} color="0xB8B8B8FF" width={1200} height={90}/>
      <group translation={[48,230]}><FocusActionButton label="REINTENTAR" onSelect={() => { void loadCatalog(true); }} width={300}/></group>
    </group>}
    <group translation={[0,472]}>
      <rectangle width={1370} height={62} color="0x171717FF" effect={<effect borderRadius={14}/>}/>
      <rectangle width={5} height={62} color="0xE50914FF" effect={<effect borderRadius={2}/>}/>
      {categories.map((category,index)=><group translation={[8+index*136,8]}><FocusActionButton label={category.label} width={130} onSelect={() => applyCategory(category.value)}/></group>)}
    </group>
    {grid.element}
  </group>;
}

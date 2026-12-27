import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy, Position } from "@roku-sdk/flex-grid";
import { FocusBoundary, useFocusActions, onPress } from "@roku-sdk/navigation";
import { createFocusHighlightPlugin } from "@roku-sdk/flex-grid/focus-highlight";
import { createSignal, onMount } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import type { MediaCard } from "../domain/media";
import { catalogProviders, ensureImportedProvidersLoaded } from "../services/catalog-service";
import { PosterCard } from "../components/PosterCard";
import { FocusActionButton } from "../components/FocusActionButton";

export interface HomeScreenProps {
  gridFocusId: object;
  restoreRow: number;
  restoreColumn: number;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
}

let cachedCatalogRows: DemoTitle[][] | null = null;
export const homeCategoryFocusRegionId = {};
const categoryFocusIds = [{}, {}, {}, {}, {}, {}, {}, {}];
let cachedProviderKey: string | null = null;

const GRID_COLUMNS = 5;
function makeGridRows(items: DemoTitle[]): DemoTitle[][] {
  const rows: DemoTitle[][] = [];
  for (let i = 0; i < items.length; i += GRID_COLUMNS) rows.push(items.slice(i, i + GRID_COLUMNS));
  return rows.length ? rows : [[]];
}

function toTitle(item: MediaCard, index: number, rowTitle: string): DemoTitle {
  const kind = item.type === "movie" ? "Película" : item.type === "series" ? "Serie" : item.type === "anime" ? "Anime" : "Vídeo";
  return {
    ...item,
    subtitle: [kind, item.year ? String(item.year) : ""].filter(Boolean).join(" · "),
    accent: ["0x3B202AFF", "0x302333FF", "0x3A2945FF", "0x38212AFF"][index % 4],
    rowTitle,
  };
}

export function HomeScreen(props: HomeScreenProps) {
  const { focusedId, setFocus } = useFocusActions();
  const gridRegionIsFocused = () => focusedId() === props.gridFocusId;
  const [status, setStatus] = createSignal("Conectando con los catálogos...");
  const [count, setCount] = createSignal(0);
  const [featured, setFeatured] = createSignal<DemoTitle | undefined>(undefined);
  const [allTitles, setAllTitles] = createSignal<DemoTitle[]>([]);
  const [activeCategory, setActiveCategory] = createSignal("Inicio");
  const [loading, setLoading] = createSignal(false);

  const grid = createFlexGrid<DemoTitle>({
    numRows: 1,
    numCols: GRID_COLUMNS,
    cellSize: [260, 320],
    cellSpacing: [22, 24],
    translation: [0, 590],
    width: 1500,
    height: 390,
    focusId: props.gridFocusId,
    declineUnhandledNavigation: true,
    initialFocus: [Math.max(0, props.restoreRow), Math.max(0, Math.min(GRID_COLUMNS - 1, props.restoreColumn))],
    focus: {
      horizontal: { strategy: fixedFocusStrategy, options: { focusOffset: 12 } },
      vertical: { strategy: floatingFocusYStrategy, options: { focusOffset: 10 } },
    },
    getCellComponent: () => PosterCard,
    plugins: [createFocusHighlightPlugin({ visible: gridRegionIsFocused, renderNode: false })],
    onEdgeReached: edge => {
      if (edge === Position.Top) setFocus(homeCategoryFocusRegionId);
    },
    onItemSelected: (row, column, item) => {
      if (!item) return false;
      props.onOpen(item, row, column);
      return true;
    },
  });

  const applyCategory = (category: string) => {
    setActiveCategory(category);
    let filtered = allTitles();
    if (category === "Películas") filtered = filtered.filter(item => item.type === "movie");
    else if (category === "Series") filtered = filtered.filter(item => item.type === "series");
    else if (category === "Anime") filtered = filtered.filter(item => item.type === "anime" || item.providerId === "animeav");
    else if (category === "AnimeAV") filtered = filtered.filter(item => item.providerId === "animeav");
    else if (category === "GnulaHD") filtered = filtered.filter(item => item.providerId === "gnulahd");
    else if (category === "LaMovie") filtered = filtered.filter(item => item.providerId === "lamovie");
    else if (category === "CatalogoGeneral") filtered = filtered.filter(item => item.providerId === "catalogogeneral");
    const categoryRows = makeGridRows(filtered);
    grid.setNumRows(categoryRows.length);
    grid.updateRows(0, categoryRows);
    setCount(filtered.length);
    setFeatured(filtered[0]);
    setStatus(filtered.length ? category + " · " + filtered.length + " títulos" : category + " · No hay títulos cargados.");
  };

  const loadCatalog = async (force = false) => {
    if (loading()) return;
    setLoading(true);
    try {
      await ensureImportedProvidersLoaded();
      const providerKey = catalogProviders.list().map(provider => provider.id).sort().join("|");
      if (!force && cachedCatalogRows && cachedCatalogRows.length > 0 && cachedProviderKey === providerKey) {
        const titles = cachedCatalogRows.flat();
        setAllTitles(titles);
        const cachedRows = makeGridRows(titles);
        grid.setNumRows(cachedRows.length);
        grid.updateRows(0, cachedRows);
        setFeatured(titles[0]);
        setCount(titles.length);
        setStatus("Catálogo listo · " + catalogProviders.getHomeDiagnostics().map(item => item.name + ": " + item.count).join(" · "));
        return;
      }
      setStatus("Consultando proveedores conectados...");
      const providerRows = await catalogProviders.getHomeRows();
      const rows = providerRows.map(providerRow => providerRow.items.map((item, index) => toTitle(item, index, providerRow.title)));
      cachedCatalogRows = rows;
      cachedProviderKey = providerKey;
      const titles = rows.flat();
      setAllTitles(titles);
      const catalogGridRows = makeGridRows(titles);
      grid.setNumRows(catalogGridRows.length);
      grid.updateRows(0, catalogGridRows);
      setFeatured(titles[0]);
      setCount(titles.length);
      const diagnostics = catalogProviders.getHomeDiagnostics().map(item =>
        item.name + ": " + item.count + (item.error ? " (error)" : "")
      ).join(" · ");
      setStatus(titles.length ? titles.length + " títulos · " + diagnostics : "No llegaron títulos. " + diagnostics);
      if (activeCategory() !== "Inicio") applyCategory(activeCategory());
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo cargar el catálogo.");
    } finally {
      setLoading(false);
    }
  };

  onMount(() => { void loadCatalog(); });

  const categories = [
    { label: "TODO", value: "Inicio" },
    { label: "PELÍCULAS", value: "Películas" },
    { label: "SERIES", value: "Series" },
    { label: "ANIME", value: "Anime" },
    { label: "ANIMEAV", value: "AnimeAV" },
    { label: "GNULAHD", value: "GnulaHD" },
    { label: "LAMOVIE", value: "LaMovie" },
    { label: "CATÁLOGO GENERAL", value: "CatalogoGeneral" },
  ];

  return (
    <group>
      <label text="STREAMBOX  /  DESCUBRE" color="0xE50914FF" width={1100} height={26} font="font:SmallBoldSystemFont" />
      <label translation={[0, 28]} text="Películas y series para cada momento" color="0xFFFFFFFF" width={1400} height={48} font="font:LargeBoldSystemFont" />
      <group translation={[0, 88]}>
        {featured() ? (
          <>
            <poster shaderCompatible uri={featured()!.backdropUrl ?? featured()!.posterUrl ?? ""} width={1500} height={360} loadDisplayMode="scaleToFill" visible={!!(featured()!.backdropUrl || featured()!.posterUrl)} />
            <rectangle width={1500} height={360} color="0x08080BD9" />
            <rectangle width={1500} height={360} color="0x09090B99" />
            <rectangle width={12} height={360} color="0xE50914FF" />
            <rectangle translation={[880, 0]} width={620} height={360} color="0x08080B66" />
            <label translation={[54, 34]} text="DESTACADO EN STREAMBOX" color="0xFF6B73FF" width={720} height={28} font="font:SmallBoldSystemFont" />
            <label translation={[54, 78]} text={featured()!.title} color="0xFFFFFFFF" width={1000} height={76} font="font:LargeBoldSystemFont" />
            <label translation={[54, 158]} text={[featured()!.year ? String(featured()!.year) : "", featured()!.type === "movie" ? "PELÍCULA" : featured()!.type === "series" ? "SERIE" : "ANIME", featured()!.rating ? "★ " + featured()!.rating : "", featured()!.providerId ?? ""].filter(Boolean).join("     ·     ").toUpperCase()} color="0xE5E5E9FF" width={950} height={30} font="font:SmallBoldSystemFont" />
            <label translation={[54, 204]} text={(featured()!.overview ?? "Descubre este título en los catálogos conectados.").slice(0, 170)} color="0xE0E0E5FF" width={900} height={66} />
            <group translation={[54, 286]}>
              <FocusActionButton label="VER DETALLES  ›" onSelect={() => props.onOpen(featured()!, 0, 0)} width={280} />
            </group>
            <poster shaderCompatible uri={featured()!.posterUrl ?? ""} translation={[1190, 28]} width={230} height={304} loadDisplayMode="scaleToFit" visible={!!featured()!.posterUrl} />
          </>
        ) : (
          <>
            <rectangle width={1500} height={360} color="0x17171BFF" effect={<effect borderRadius={16} />} />
            <rectangle width={10} height={360} color="0xE50914FF" />
            <label translation={[54, 52]} text="TU CINE, EN UN SOLO LUGAR" color="0xFFFFFFFF" width={1100} height={58} font="font:LargeBoldSystemFont" />
            <label translation={[54, 126]} text={status()} color="0xC2C2C9FF" width={1200} height={72} />
            <group translation={[54, 232]}>
              <FocusActionButton label={loading() ? "CARGANDO CATÁLOGOS…" : "VOLVER A INTENTAR"} onSelect={() => { void loadCatalog(true); }} width={330} />
            </group>
          </>
        )}
      </group>

      <group translation={[0, 470]}>
        <label text="EXPLORAR CATÁLOGO" color="0xFFFFFFFF" width={500} height={30} font="font:MediumBoldSystemFont" />
        <label translation={[900, 2]} text={count() ? count() + " títulos disponibles" : status()} color="0x85858DFF" width={570} height={26} />
        <FocusBoundary focusId={homeCategoryFocusRegionId} navigation="horizontal" initialFocus={categoryFocusIds[0]} rememberLastFocus={true} onUnhandledKey={{ down: onPress(() => setFocus(props.gridFocusId)) }}>
          <group translation={[0, 42]}>
            {categories.map((category, index) => (
              <group translation={[index * 188, 0]}>
                <FocusActionButton
                  label={category.label}
                  width={174}
                  compact={true}
                  focusId={categoryFocusIds[index]}
                  onSelect={() => applyCategory(category.value)}
                />
              </group>
            ))}
          </group>
        </FocusBoundary>
      </group>
      <label translation={[0, 550]} text={activeCategory() === "Inicio" ? "PARA DESCUBRIR" : activeCategory().toUpperCase()} color="0xFFFFFFFF" width={1000} height={30} font="font:MediumBoldSystemFont" />
      {grid.element}
    </group>
  );
}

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
    cellSize: [316, 340],
    cellSpacing: [22, 24],
    translation: [0, 676],
    width: 1730,
    height: 370,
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
      {featured() ? (
        <group>
          <poster shaderCompatible uri={featured()!.backdropUrl ?? featured()!.posterUrl ?? ""} width={1730} height={540} loadDisplayMode="scaleToZoom" />
          <poster uri="pkg:/images/hero_fade.png" width={1730} height={540} />
          <label translation={[50, 190]} width={900} height={28} color="0xD4D4D4FF" font="font:SmallBoldSystemFont"
            text={[featured()!.year, featured()!.rating ? "★ " + featured()!.rating : "", featured()!.providerId].filter(Boolean).join("   ").toUpperCase()} />
          <label translation={[50, 228]} width={1000} height={80} color="0xFFFFFFFF" font="font:LargeBoldSystemFont" text={featured()!.title.toUpperCase()} />
          <label translation={[50, 316]} width={820} height={70} wrap={true} maxLines={2} color="0xD4D4D4FF" font="font:SmallSystemFont" text={featured()!.overview ?? ""} />
          <group translation={[50, 420]}>
            <FocusActionButton label="▶  Ver detalles" onSelect={() => props.onOpen(featured()!, 0, 0)} width={300} />
          </group>
        </group>
      ) : (
        <group>
          <label translation={[50, 228]} width={1200} height={80} color="0xFFFFFFFF" text={status()} />
          <group translation={[50, 420]}>
            <FocusActionButton label={loading() ? "Cargando…" : "Volver a intentar"} onSelect={() => { void loadCatalog(true); }} width={330} />
          </group>
        </group>
      )}
      <FocusBoundary focusId={homeCategoryFocusRegionId} navigation="horizontal" initialFocus={categoryFocusIds[0]} rememberLastFocus={true} onUnhandledKey={{ down: onPress(() => setFocus(props.gridFocusId)) }}>
        <group translation={[0, 556]}>
          {categories.map((category, index) => (
            <group translation={[index * 214, 0]}>
              <FocusActionButton label={category.label} width={200} compact={true} focusId={categoryFocusIds[index]} onSelect={() => applyCategory(category.value)} />
            </group>
          ))}
        </group>
      </FocusBoundary>
      <rectangle translation={[0, 628]} width={7} height={28} color="0xE50914FF" />
      <label translation={[22, 624]} width={1000} height={36} color="0xFFFFFFFF" font="font:MediumBoldSystemFont"
        text={activeCategory() === "Inicio" ? "Tendencias ahora" : activeCategory()} />
      {grid.element}
    </group>
  );
}

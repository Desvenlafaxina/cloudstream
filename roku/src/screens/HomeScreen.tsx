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
  initialCategory?: string;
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
    accent: ["0x173B2DFF", "0x1C332AFF", "0x214536FF", "0x142A22FF"][index % 4],
    rowTitle,
    rank: index + 1,
  };
}

export function HomeScreen(props: HomeScreenProps) {
  const { focusedId, setFocus } = useFocusActions();
  const gridRegionIsFocused = () => focusedId() === props.gridFocusId;
  const [status, setStatus] = createSignal("Conectando con los catálogos...");
  const [count, setCount] = createSignal(0);
  const [featured, setFeatured] = createSignal<DemoTitle | undefined>(undefined);
  const [allTitles, setAllTitles] = createSignal<DemoTitle[]>([]);
  const [activeCategory, setActiveCategory] = createSignal(props.initialCategory ?? "Inicio");
  const [loading, setLoading] = createSignal(false);

  const grid = createFlexGrid<DemoTitle>({
    numRows: 1,
    numCols: GRID_COLUMNS,
    cellSize: [238, 318],
    cellSpacing: [18, 22],
    translation: [0, 650],
    width: 1500,
    height: 360,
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
        if (activeCategory() !== "Inicio") applyCategory(activeCategory());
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
      <label text="STREAMBOX  /  DESCUBRE" color="0x64D6A8FF" width={1100} height={30} font="font:SmallBoldSystemFont" />
      <label translation={[0, 28]} text="Tu próximo maratón empieza aquí" color="0xF5F7F2FF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 82]} text={count() ? count() + " títulos en " + activeCategory() : status()} color="0xA5BDB4FF" width={1600} height={30} />

      {featured() ? (
        <group translation={[0, 120]}>
          <poster shaderCompatible uri={featured()!.backdropUrl ?? featured()!.posterUrl ?? ""} width={1500} height={390} loadDisplayMode="scaleToFill" visible={!!(featured()!.backdropUrl || featured()!.posterUrl)} />
          <rectangle width={1500} height={390} color="0x06110DD9" effect={<effect borderRadius={28} />} />
          <rectangle width={8} height={370} color="0x6DE0A7FF" effect={<effect borderRadius={4} />} />
          <label translation={[42, 30]} text="DESTACADO  /  STREAMBOX" color="0xFF737BFF" width={600} height={28} font="font:SmallBoldSystemFont" />
          <label translation={[42, 72]} text={featured()!.title} color="0xFFFFFFFF" width={1120} height={62} font="font:LargeBoldSystemFont" />
          <label translation={[42, 146]} text={[featured()!.year ? String(featured()!.year) : "", featured()!.type === "movie" ? "Película" : featured()!.type === "series" ? "Serie" : "Anime", featured()!.rating ? "★ " + featured()!.rating : ""].filter(Boolean).join("   ·   ")} color="0xD0D0D6FF" width={850} height={30} />
          <label translation={[42, 190]} text={(featured()!.overview ?? "Explora este título en los catálogos conectados.").slice(0, 135)} color="0xD0D0D6FF" width={900} height={54} />
          <group translation={[42, 292]}>
            <FocusActionButton label="VER DETALLES" onSelect={() => props.onOpen(featured()!, 0, 0)} width={250} />
          </group>
          <poster uri={featured()!.posterUrl ?? ""} translation={[1230, 18]} width={230} height={330} loadDisplayMode="scaleToFit" visible={!!featured()!.posterUrl} />
        </group>
      ) : (
        <group translation={[0, 92]}>
          <rectangle width={1500} height={300} color="0x102A23FF" effect={<effect borderRadius={22} />} />
          <label translation={[42, 38]} text="TU CATÁLOGO, EN UN SOLO LUGAR" color="0xF4F7FCFF" width={1000} height={52} font="font:LargeBoldSystemFont" />
          <label translation={[42, 104]} text={status()} color="0xA5A5ADFF" width={1160} height={70} />
          <group translation={[42, 208]}>
            <FocusActionButton label={loading() ? "CARGANDO..." : "REINTENTAR"} onSelect={() => { void loadCatalog(true); }} width={260} />
          </group>
        </group>
      )}

      <rectangle translation={[-4, 510]} width={1500} height={82} color="0x10231CFF" effect={<effect borderRadius={22} />} />
      <label translation={[24, 518]} text="EXPLORA POR CATEGORÍA" color="0xF5F7F2FF" width={700} height={30} font="font:MediumBoldSystemFont" />
      <FocusBoundary
        focusId={homeCategoryFocusRegionId}
        navigation="horizontal"
        initialFocus={categoryFocusIds[0]}
        rememberLastFocus={true}
        onUnhandledKey={{ down: onPress(() => setFocus(props.gridFocusId)) }}
      >
        <group translation={[24, 550]}>
          {categories.map((category, index) => (
            <group translation={[index * 170, 0]}>
              <FocusActionButton
                label={category.label}
                width={158}
                compact={true}
                active={activeCategory() === category.value}
                focusId={categoryFocusIds[index]}
                onSelect={() => applyCategory(category.value)}
              />
            </group>
          ))}
        </group>
      </FocusBoundary>
      <label translation={[0, 610]} text={activeCategory() === "Inicio" ? "TENDENCIAS AHORA" : "RESULTADOS DE " + activeCategory().toUpperCase()} color="0x8AE7B7FF" width={900} height={30} font="font:MediumBoldSystemFont" />
      {grid.element}
    </group>
  );
}

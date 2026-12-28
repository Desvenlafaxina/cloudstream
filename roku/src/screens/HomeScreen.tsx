import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy, Position } from "@roku-sdk/flex-grid";
import { createFocusHighlightPlugin } from "@roku-sdk/flex-grid/focus-highlight";
import { createRowTitlePlugin } from "@roku-sdk/flex-grid/row-titles";
import { FocusBoundary, useFocusActions, onPress } from "@roku-sdk/navigation";
import { createSignal, onMount } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import type { MediaCard } from "../domain/media";
import { catalogProviders, ensureImportedProvidersLoaded } from "../services/catalog-service";
import { PosterCard } from "../components/PosterCard";
import { FocusActionButton } from "../components/FocusActionButton";
import { AppRepository, RokuRegistryStorage } from "../services/storage";

export interface HomeScreenProps {
  gridFocusId: object;
  restoreRow: number;
  restoreColumn: number;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
  initialCategory?: string;
}

const repository = new AppRepository(new RokuRegistryStorage());
let cachedCatalogRows: DemoTitle[][] | null = null;
export const homeCategoryFocusRegionId = {};
const categoryFocusIds = [{}, {}, {}, {}, {}, {}, {}, {}];
let cachedProviderKey: string | null = null;
const MAX_SHELVES = 10;
const MAX_SHELF_ITEMS = 80;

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

type Shelf = { title: string; items: DemoTitle[] };

function makeShelves(
  titles: DemoTitle[],
  favorites: MediaCard[],
  history: MediaCard[],
  category: string,
): Shelf[] {
  const asShelf = (title: string, items: MediaCard[]) => ({
    title,
    items: items.slice(0, MAX_SHELF_ITEMS).map((item, index) => toTitle(item, index, title)),
  });
  if (category !== "Inicio") {
    let filtered = titles;
    if (category === "Películas") filtered = titles.filter(item => item.type === "movie");
    else if (category === "Series") filtered = titles.filter(item => item.type === "series");
    else if (category === "Anime") filtered = titles.filter(item => item.type === "anime" || item.providerId === "animeav");
    else if (category === "AnimeAV") filtered = titles.filter(item => item.providerId === "animeav");
    else if (category === "GnulaHD") filtered = titles.filter(item => item.providerId === "gnulahd");
    else if (category === "LaMovie") filtered = titles.filter(item => item.providerId === "lamovie");
    else if (category === "CatalogoGeneral") filtered = titles.filter(item => item.providerId === "catalogogeneral");
    return filtered.length ? [asShelf(category === "CatalogoGeneral" ? "CATÁLOGO GENERAL" : category.toUpperCase(), filtered)] : [];
  }

  const movieItems = titles.filter(item => item.type === "movie");
  const seriesItems = titles.filter(item => item.type === "series");
  const animeItems = titles.filter(item => item.type === "anime" || item.providerId === "animeav");
  const generalItems = titles.filter(item => item.providerId === "catalogogeneral");
  const shelves = [
    asShelf("TENDENCIAS AHORA", titles),
    asShelf("MI LISTA", favorites),
    asShelf("CONTINUAR VIENDO", history),
    asShelf("PELÍCULAS", movieItems),
    asShelf("SERIES", seriesItems),
    asShelf("ANIME", animeItems),
    asShelf("CATÁLOGO GENERAL", generalItems),
    asShelf("ANIMEAV", titles.filter(item => item.providerId === "animeav")),
    asShelf("GNULAHD", titles.filter(item => item.providerId === "gnulahd")),
    asShelf("LAMOVIE", titles.filter(item => item.providerId === "lamovie")),
  ];
  return shelves.filter(shelf => shelf.items.length > 0).slice(0, MAX_SHELVES);
}

export function HomeScreen(props: HomeScreenProps) {
  const { focusedId, setFocus } = useFocusActions();
  const gridRegionIsFocused = () => focusedId() === props.gridFocusId;
  const [status, setStatus] = createSignal("Conectando con los catálogos...");
  const [count, setCount] = createSignal(0);
  const [featured, setFeatured] = createSignal<DemoTitle | undefined>(undefined);
  const [allTitles, setAllTitles] = createSignal<DemoTitle[]>([]);
  const [shelfTitles, setShelfTitles] = createSignal<string[]>([]);
  const [activeCategory, setActiveCategory] = createSignal(props.initialCategory ?? "Inicio");
  const [loading, setLoading] = createSignal(false);

  const grid = createFlexGrid<DemoTitle>({
    numRows: 1,
    numCols: MAX_SHELF_ITEMS,
    cellSize: [190, 226],
    cellSpacing: [18, 30],
    translation: [0, 530],
    width: 1500,
    height: 450,
    focusId: props.gridFocusId,
    declineUnhandledNavigation: true,
    initialFocus: [Math.max(0, props.restoreRow), Math.max(0, Math.min(MAX_SHELF_ITEMS - 1, props.restoreColumn))],
    focus: {
      horizontal: { strategy: fixedFocusStrategy, options: { focusOffset: 12 } },
      vertical: { strategy: floatingFocusYStrategy, options: { focusOffset: 10 } },
    },
    getCellComponent: () => PosterCard,
    plugins: [
      createFocusHighlightPlugin({ visible: gridRegionIsFocused, renderNode: false }),
      createRowTitlePlugin({
        height: 38,
        renderRowTitle: row => (
          <label text={shelfTitles()[row] ?? ""} color="0x8AE7B7FF"
            width={1400} height={30} font="font:MediumBoldSystemFont" />
        ),
      }),
    ],
    onEdgeReached: edge => {
      if (edge === Position.Top) setFocus(homeCategoryFocusRegionId);
    },
    onItemSelected: (row, column, item) => {
      if (!item) return false;
      props.onOpen(item, row, column);
      return true;
    },
  });

  const applyCategory = async (category: string) => {
    setActiveCategory(category);
    const [favorites, history] = category === "Inicio"
      ? await Promise.all([repository.getFavorites(), repository.getHistory()])
      : [[], []] as [MediaCard[], MediaCard[]];
    const shelves = makeShelves(allTitles(), favorites, history, category);
    const rows = shelves.map(shelf => shelf.items);
    setShelfTitles(shelves.map(shelf => shelf.title));
    grid.setNumRows(Math.max(1, rows.length));
    grid.updateRows(0, rows.length ? rows : [[]]);
    const visibleTitles = rows.flat();
    setCount(category === "Inicio" ? allTitles().length : visibleTitles.length);
    setFeatured(visibleTitles[0] ?? allTitles()[0]);
    setStatus(visibleTitles.length
      ? (category === "Inicio" ? allTitles().length + " títulos · " + shelves.length + " estanterías" : category + " · " + visibleTitles.length + " títulos")
      : category + " · No hay títulos cargados.");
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
        await applyCategory(activeCategory());
        return;
      }
      setStatus("Consultando proveedores conectados...");
      const providerRows = await catalogProviders.getHomeRows();
      const rows = providerRows.map(providerRow => providerRow.items.map((item, index) => toTitle(item, index, providerRow.title)));
      cachedCatalogRows = rows;
      cachedProviderKey = providerKey;
      const titles = rows.flat();
      setAllTitles(titles);
      const diagnostics = catalogProviders.getHomeDiagnostics().map(item =>
        item.name + ": " + item.count + (item.error ? " (error)" : "")
      ).join(" · ");
      await applyCategory(activeCategory());
      setStatus(titles.length ? titles.length + " títulos · " + diagnostics : "No llegaron títulos. " + diagnostics);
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
        <group translation={[0, 112]}>
          <poster shaderCompatible uri={featured()!.backdropUrl ?? featured()!.posterUrl ?? ""} width={1500} height={280} loadDisplayMode="scaleToFill" visible={!!(featured()!.backdropUrl || featured()!.posterUrl)} />
          <rectangle width={1500} height={280} color="0x06110DD9" effect={<effect borderRadius={28} />} />
          <rectangle width={8} height={260} color="0x6DE0A7FF" effect={<effect borderRadius={4} />} />
          <label translation={[42, 24]} text="DESTACADO  /  STREAMBOX" color="0x8AE7B7FF" width={600} height={28} font="font:SmallBoldSystemFont" />
          <label translation={[42, 62]} text={featured()!.title} color="0xFFFFFFFF" width={1120} height={58} font="font:LargeBoldSystemFont" />
          <label translation={[42, 124]} text={[featured()!.year ? String(featured()!.year) : "", featured()!.type === "movie" ? "Película" : featured()!.type === "series" ? "Serie" : "Anime", featured()!.rating ? "★ " + featured()!.rating : ""].filter(Boolean).join("   ·   ")} color="0xD0D0D6FF" width={850} height={30} />
          <label translation={[42, 160]} text={(featured()!.overview ?? "Explora este título en los catálogos conectados.").slice(0, 125)} color="0xD0D0D6FF" width={900} height={48} />
          <group translation={[42, 220]}>
            <FocusActionButton label="VER DETALLES" onSelect={() => props.onOpen(featured()!, 0, 0)} width={250} />
          </group>
          <poster uri={featured()!.posterUrl ?? ""} translation={[1230, 12]} width={190} height={256} loadDisplayMode="scaleToFit" visible={!!featured()!.posterUrl} />
        </group>
      ) : (
        <group translation={[0, 112]}>
          <rectangle width={1500} height={280} color="0x102A23FF" effect={<effect borderRadius={22} />} />
          <label translation={[42, 38]} text="TU CATÁLOGO, EN UN SOLO LUGAR" color="0xF4F7FCFF" width={1000} height={52} font="font:LargeBoldSystemFont" />
          <label translation={[42, 104]} text={status()} color="0xA5A5ADFF" width={1160} height={70} />
          <group translation={[42, 208]}>
            <FocusActionButton label={loading() ? "CARGANDO..." : "REINTENTAR"} onSelect={() => { void loadCatalog(true); }} width={260} />
          </group>
        </group>
      )}

      <rectangle translation={[-4, 410]} width={1500} height={76} color="0x10231CFF" effect={<effect borderRadius={20} />} />
      <label translation={[24, 416]} text="EXPLORA POR CATEGORÍA" color="0xF5F7F2FF" width={700} height={26} font="font:MediumBoldSystemFont" />
      <FocusBoundary
        focusId={homeCategoryFocusRegionId}
        navigation="horizontal"
        initialFocus={categoryFocusIds[0]}
        rememberLastFocus={true}
        onUnhandledKey={{ down: onPress(() => setFocus(props.gridFocusId)) }}
      >
        <group translation={[24, 446]}>
          {categories.map((category, index) => (
            <group translation={[index * 170, 0]}>
              <FocusActionButton
                label={category.label}
                width={158}
                compact={true}
                active={activeCategory() === category.value}
                focusId={categoryFocusIds[index]}
                onSelect={() => { void applyCategory(category.value); }}
              />
            </group>
          ))}
        </group>
      </FocusBoundary>
      <label translation={[0, 500]} text={activeCategory() === "Inicio" ? "DESCUBRE ESTANTERÍAS" : "RESULTADOS DE " + activeCategory().toUpperCase()} color="0x8AE7B7FF" width={900} height={26} font="font:MediumBoldSystemFont" />
      {grid.element}
    </group>
  );
}

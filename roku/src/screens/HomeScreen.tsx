import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy } from "@roku-sdk/flex-grid";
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

const accents = ["0x202020FF", "0x303030FF", "0x252525FF", "0x353535FF", "0x282828FF"];
let cachedCatalogRows: DemoTitle[][] | null = null;
let cachedProviderKey: string | null = null;

function toTitle(item: MediaCard, index: number, rowTitle: string): DemoTitle {
  const kind = item.type === "movie" ? "Película" : item.type === "series" ? "Serie" : item.type === "anime" ? "Anime" : "Vídeo";
  return {
    ...item,
    subtitle: [kind, item.year ? String(item.year) : ""].filter(Boolean).join(" · "),
    accent: accents[index % accents.length],
    rowTitle,
  };
}

// Build 198: provider-level catalogue diagnostics and recovery from empty cache.
// Build 192: stronger StreamBox identity and a clipped, warm-accented catalogue.
export function HomeScreen(props: HomeScreenProps) {
  const [status, setStatus] = createSignal("Conectando con los catálogos...");
  const [count, setCount] = createSignal(0);
  const [featured, setFeatured] = createSignal<DemoTitle | undefined>(undefined);
  const grid = createFlexGrid<DemoTitle>({
    numRows: 8,
    numCols: 30,
    cellSize: [224, 336],
    cellSpacing: [30, 30],
    translation: [0, 548],
    width: 1370,
    height: 430,
    focusId: props.gridFocusId,
    declineUnhandledNavigation: true,
    initialFocus: [Math.max(0, Math.min(7, props.restoreRow)), Math.max(0, Math.min(29, props.restoreColumn))],
    focus: {
      horizontal: { strategy: fixedFocusStrategy, options: { focusOffset: 12 } },
      vertical: { strategy: floatingFocusYStrategy, options: { focusOffset: 10 } },
    },
    getCellComponent: () => PosterCard,
    plugins: [createFocusHighlightPlugin({ visible: () => true, renderNode: false })],
    onItemSelected: (row, column, item) => {
      if (!item) return false;
      props.onOpen(item, row, column);
      return true;
    },
  });

  onMount(() => {
    void (async () => {
      try {
        await ensureImportedProvidersLoaded();
        const providerKey = catalogProviders.list().map(provider => provider.id).sort().join("|");
        if (cachedCatalogRows && cachedCatalogRows.length > 0 && cachedProviderKey === providerKey) {
          grid.setNumRows(cachedCatalogRows.length);
          grid.updateRows(0, cachedCatalogRows);
          setFeatured(cachedCatalogRows[0]?.[0]);
          setCount(cachedCatalogRows.reduce((sum, row) => sum + row.length, 0));
          setStatus("Catálogo en caché · " + catalogProviders.getHomeDiagnostics().map(item => item.name + ": " + item.count).join(" | "));
          return;
        }

        const providerRows = await catalogProviders.getHomeRows();
        const rows = providerRows.map(providerRow =>
          providerRow.items.map((item, columnIndex) => toTitle(item, columnIndex, providerRow.title))
        );
        grid.setNumRows(rows.length);
        grid.updateRows(0, rows);
        cachedCatalogRows = rows;
        cachedProviderKey = providerKey;
        setFeatured(rows[0]?.[0]);
        const total = rows.reduce((sum, row) => sum + row.length, 0);
        setCount(total);
        const failures = catalogProviders.getHomeErrors();
        const diagnostics = catalogProviders.getHomeDiagnostics().map(item =>
          item.name + ": " + item.count + (item.error ? " (error)" : "")
        ).join(" · ");
        setStatus(total > 0
          ? total + " títulos · " + diagnostics
          : "Sin títulos · " + diagnostics + (failures.length ? " · Revisa conexión/API." : ""));
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "No se pudo cargar el catálogo.");
      }
    })();
  });

  return (
    <group>
      <rectangle width={48} height={48} color="0xE50914FF" effect={<effect borderRadius={15} />} />
      <label translation={[9, 7]} text="S" color="0xFFFFFFFF" width={30} height={34} font="font:LargeBoldSystemFont" />
      <label translation={[60, 0]} text="STREAMBOX" color="0xFFFFFFFF" width={1300} height={48} font="font:LargeBoldSystemFont" />
      <label translation={[60, 48]} text={count() ? `${count()} títulos en tus catálogos` : status()} color="0xA8A8A8FF" width={1300} height={34} />
      <group translation={[0, 86]}>
        <rectangle width={1370} height={30} color="0x171717FF" effect={<effect borderRadius={8} />} />
        <rectangle width={5} height={30} color="0xE50914FF" effect={<effect borderRadius={2} />} />
        <label translation={[18, 3]} text="PELÍCULAS  ·  SERIES  ·  ANIME  ·  CORTOMETRAJES" color="0xE8DFEEFF" width={900} height={26} />
        <label translation={[1030, 3]} text="CATÁLOGOS" color="0xE50914FF" width={280} height={26} />
      </group>
      {featured() ? (
        <group translation={[0, 128]}>
          <poster uri={featured()!.backdropUrl ?? featured()!.posterUrl ?? ""} width={1370} height={330} loadDisplayMode="scaleToFill" visible={!!(featured()!.backdropUrl || featured()!.posterUrl)} />
          <rectangle width={1370} height={300} color="0x080808E8" effect={<effect borderRadius={22} />} />
          <rectangle translation={[0, 300]} width={1370} height={30} color="0x202020FF" />
          <label translation={[48, 46]} text="DESTACADO" color="0xFF6666FF" width={600} height={32} />
          <label translation={[48, 94]} text={featured()!.title} color="0xFFFFFFFF" width={920} height={64} font="font:LargeBoldSystemFont" />
          <label translation={[48, 174]} text={featured()!.overview ?? featured()!.subtitle} color="0xE0E0E0FF" width={900} height={72} />
          <group translation={[48, 250]}>
            <FocusActionButton label="VER DETALLES" onSelect={() => props.onOpen(featured()!, 0, 0)} width={300} />
          </group>
          <poster uri={featured()!.posterUrl ?? ""} translation={[1060, 24]} width={220} height={282} loadDisplayMode="scaleToFit" visible={!!featured()!.posterUrl} />
        </group>
      ) : null}
      <group translation={[0, 472]}>
        <rectangle width={1370} height={62} color="0x171717FF" effect={<effect borderRadius={14} />} />
        <rectangle width={5} height={62} color="0xE50914FF" effect={<effect borderRadius={2} />} />
        <label translation={[26, 15]} text="EXPLORA POR CATEGORÍA" color="0xFFFFFFFF" width={420} height={34} font="font:MediumBoldSystemFont" />
        <label translation={[760, 15]} text="NOVEDADES   ·   MÁS VISTO   ·   RECOMENDADOS" color="0xA0A0A0FF" width={590} height={34} />
      </group>
      {grid.element}
    </group>
  );
}

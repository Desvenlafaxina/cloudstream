import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy } from "@roku-sdk/flex-grid";
import { createFocusHighlightPlugin } from "@roku-sdk/flex-grid/focus-highlight";
import { createSignal, onMount } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import type { MediaCard } from "../domain/media";
import { catalogProviders, ensureImportedProvidersLoaded } from "../services/catalog-service";
import { PosterCard } from "../components/PosterCard";

export interface HomeScreenProps {
  gridFocusId: object;
  restoreRow: number;
  restoreColumn: number;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
}

const accents = ["0x253C63FF", "0x60334FFF", "0x31564FFF", "0x66452FFF", "0x343B68FF"];
let cachedCatalogRows: DemoTitle[][] | null = null;
let cachedProviderKey: string | null = null;

function toTitle(item: MediaCard, index: number, rowTitle: string): DemoTitle {
  const kind = item.type === "movie" ? "Película" : item.type === "series" ? "Serie" : item.type === "anime" ? "Anime" : "Vídeo";
  return {
    ...item,
    subtitle: [kind, item.year ? String(item.year) : "", item.providerId ?? ""].filter(Boolean).join(" · "),
    accent: accents[index % accents.length],
    rowTitle,
  };
}

export function HomeScreen(props: HomeScreenProps) {
  const [status, setStatus] = createSignal("Conectando con los catálogos...");
  const [count, setCount] = createSignal(0);
  const grid = createFlexGrid<DemoTitle>({
    // FlexGrid virtualizes its viewport. Keep a generous column capacity while
    // retaining the existing poster layout and focus strategies.
    numRows: 8,
    numCols: 30,
    cellSize: [220, 330],
    cellSpacing: [26, 28],
    translation: [0, 144],
    width: 1370,
    height: 790,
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
        // Restore installed adapters before deciding whether the cached catalog
        // is still valid. Installing an extension must make its titles visible
        // when the user returns to Home without restarting the channel.
        await ensureImportedProvidersLoaded();
        const providerKey = catalogProviders.list().map(provider => provider.id).sort().join("|");
        if (cachedCatalogRows && cachedProviderKey === providerKey) {
          grid.setNumRows(cachedCatalogRows.length);
          grid.updateRows(0, cachedCatalogRows);
          setCount(cachedCatalogRows.reduce((sum, row) => sum + row.length, 0));
          setStatus("Catálogo en caché");
          return;
        }

        const providerRows = await catalogProviders.getHomeRows();
        // Keep every row and every returned card; do not truncate provider output.
        const rows = providerRows.map(providerRow =>
          providerRow.items.map((item, columnIndex) => toTitle(item, columnIndex, providerRow.title))
        );
        grid.setNumRows(rows.length);
        grid.updateRows(0, rows);
        cachedCatalogRows = rows;
        cachedProviderKey = providerKey;
        const total = rows.reduce((sum, row) => sum + row.length, 0);
        setCount(total);
        const failures = catalogProviders.getHomeErrors();
        setStatus(total > 0
          ? (failures.length ? "Algunos catálogos no respondieron" : "Catálogo actualizado")
          : "No se recibieron títulos. Revisa la conexión o la clave TMDB.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "No se pudo cargar el catálogo.");
      }
    })();
  });

  return (
    <group>
      <label text="Descubre" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 60]} text={count() ? `Catálogos reales · ${count()} títulos · TMDB / TVmaze / Kitsu / Blender / NASA / Internet Archive` : status()} color="0x9EA3B5FF" width={1300} height={38} />
      {grid.element}
      <label translation={[0, 956]} text="Este producto utiliza la API de TMDB y no está avalado ni certificado por TMDB." color="0x7F8799FF" width={1300} height={28} />
    </group>
  );
}

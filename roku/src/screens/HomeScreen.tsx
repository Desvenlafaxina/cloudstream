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

// Build 188: expanded catalogue layout and category navigation.
export function HomeScreen(props: HomeScreenProps) {
  const [status, setStatus] = createSignal("Conectando con los catálogos...");
  const [count, setCount] = createSignal(0);
  const [featured, setFeatured] = createSignal<DemoTitle | undefined>(undefined);
  const grid = createFlexGrid<DemoTitle>({
    numRows: 8,
    numCols: 30,
    cellSize: [200, 300],
    cellSpacing: [20, 22],
    translation: [0, 490],
    width: 1370,
    height: 500,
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
        if (cachedCatalogRows && cachedProviderKey === providerKey) {
          grid.setNumRows(cachedCatalogRows.length);
          grid.updateRows(0, cachedCatalogRows);
          setFeatured(cachedCatalogRows[0]?.[0]);
          setCount(cachedCatalogRows.reduce((sum, row) => sum + row.length, 0));
          setStatus("Catálogo en caché");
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
      <label text="STREAMBOX" color="0xFFFFFFFF" width={1300} height={54} font="font:LargeBoldSystemFont" />
      <label translation={[0, 52]} text={count() ? `${count()} títulos en tus catálogos` : status()} color="0xAEB5C8FF" width={1300} height={34} />
      <group translation={[0, 54]}>
        <rectangle width={1370} height={30} color="0x171B28FF" />
        <label translation={[18, 3]} text="PELÍCULAS" color="0xD7D9E4FF" width={180} height={26} />
        <label translation={[210, 3]} text="SERIES" color="0xD7D9E4FF" width={140} height={26} />
        <label translation={[370, 3]} text="ANIME" color="0xD7D9E4FF" width={140} height={26} />
        <label translation={[530, 3]} text="CORTOMETRAJES" color="0xD7D9E4FF" width={240} height={26} />
        <label translation={[1110, 3]} text="CATÁLOGO" color="0xB8A7FFFF" width={220} height={26} />
      </group>
      {featured() ? (
        <group translation={[0, 96]}>
          <poster uri={featured()!.backdropUrl ?? featured()!.posterUrl ?? ""} width={1370} height={300} loadDisplayMode="scaleToFill" visible={!!(featured()!.backdropUrl || featured()!.posterUrl)} />
          <rectangle width={1370} height={300} color="0x080B14E8" />
          <rectangle translation={[0, 270]} width={1370} height={30} color="0x10131DFF" />
          <label translation={[42, 38]} text="DESTACADO" color="0xC5B9FFFF" width={600} height={32} />
          <label translation={[42, 78]} text={featured()!.title} color="0xFFFFFFFF" width={920} height={64} font="font:LargeBoldSystemFont" />
          <label translation={[42, 150]} text={featured()!.overview ?? featured()!.subtitle} color="0xE1E4ECFF" width={900} height={72} />
          <group translation={[42, 224]}>
            <FocusActionButton label="▶  VER AHORA" onSelect={() => props.onOpen(featured()!, 0, 0)} width={300} />
          </group>
          <poster uri={featured()!.posterUrl ?? ""} translation={[1080, 20]} width={190} height={250} loadDisplayMode="scaleToFit" visible={!!featured()!.posterUrl} />
        </group>
      ) : null}
      <group translation={[0, 410]}>
        <rectangle width={1370} height={54} color="0x191D2AFF" />
        <label translation={[22, 12]} text="EXPLORA POR CATEGORÍA" color="0xFFFFFFFF" width={420} height={34} font="font:MediumBoldSystemFont" />
        <label translation={[760, 12]} text="NOVEDADES   ·   MÁS VISTO   ·   RECOMENDADOS" color="0xAEB5C8FF" width={590} height={34} />
      </group>
      {grid.element}
      <label translation={[0, 1020]} text="Elige una portada para ver su ficha y las fuentes disponibles." color="0x7F8799FF" width={1300} height={28} />
    </group>
  );
}

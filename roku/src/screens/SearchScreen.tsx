import { createSignal } from "@roku-sdk/solid";
import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy } from "@roku-sdk/flex-grid";
import { createFocusHighlightPlugin } from "@roku-sdk/flex-grid/focus-highlight";
import { useFocusActions } from "@roku-sdk/navigation";
import { StandardKeyboardDialog } from "@roku-sdk/components";
import type { DemoTitle } from "../domain/demo-catalog";
import type { MediaCard } from "../domain/media";
import { catalogProviders, ensureImportedProvidersLoaded } from "../services/catalog-service";
import { PosterCard } from "../components/PosterCard";
import { FocusActionButton } from "../components/FocusActionButton";
import { SEARCH_GLYPH } from "@roku-sdk/components/glyphs";

const searchGridFocusId = {};
const accents = ["0x173B2DFF", "0x1C332AFF", "0x214536FF", "0x142A22FF", "0x285E46FF"];
const SEARCH_COLUMNS = 6;
let cachedSearchQuery = "";
let cachedSearchResults: DemoTitle[] = [];
let cachedSearchStatus = "Busca películas, series y anime en los catálogos conectados.";
let cachedSearchCount = 0;
function makeSearchRows(items: DemoTitle[]): DemoTitle[][] {
  const rows: DemoTitle[][] = [];
  for (let i = 0; i < items.length; i += SEARCH_COLUMNS) rows.push(items.slice(i, i + SEARCH_COLUMNS));
  return rows.length ? rows : [[]];
}

function toTitle(item: MediaCard, index: number): DemoTitle {
  const kind = item.type === "movie" ? "Película" : item.type === "series" ? "Serie" : item.type === "anime" ? "Anime" : "Vídeo";
  return {
    ...item,
    subtitle: [kind, item.year ? String(item.year) : ""].filter(Boolean).join(" · "),
    accent: accents[index % accents.length],
    rowTitle: "Resultados de búsqueda",
    rank: index + 1,
  };
}

export function SearchScreen(props: {
  initialFocusId: object;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
}) {
  const { focusedId } = useFocusActions();
  const gridRegionIsFocused = () => focusedId() === searchGridFocusId;
  const [showKeyboard, setShowKeyboard] = createSignal(false);
  const [closeKeyboard, setCloseKeyboard] = createSignal(false);
  const [query, setQueryState] = createSignal(cachedSearchQuery);
  const setQuery = (value: string) => { cachedSearchQuery = value; setQueryState(value); };
  const [status, setStatusState] = createSignal(cachedSearchStatus);
  const setStatus = (value: string) => { cachedSearchStatus = value; setStatusState(value); };
  const [count, setCountState] = createSignal(cachedSearchCount);
  const setCount = (value: number) => { cachedSearchCount = value; setCountState(value); };
  const grid = createFlexGrid<DemoTitle>({
    numRows: 1,
    numCols: SEARCH_COLUMNS,
    cellSize: [196, 286],
    cellSpacing: [22, 24],
    translation: [0, 290],
    width: 1370,
    height: 680,
    focusId: searchGridFocusId,
    declineUnhandledNavigation: true,
    initialFocus: [0, 0],
    focus: {
      horizontal: { strategy: fixedFocusStrategy, options: { focusOffset: 12 } },
      vertical: { strategy: floatingFocusYStrategy, options: { focusOffset: 10 } },
    },
    getCellComponent: () => PosterCard,
    plugins: [createFocusHighlightPlugin({ visible: gridRegionIsFocused, renderNode: false })],
    onItemSelected: (_row, column, item) => {
      if (!item) return false;
      props.onOpen(item, 0, column);
      return true;
    },
  });

  if (cachedSearchResults.length) {
    const restoredRows = makeSearchRows(cachedSearchResults);
    grid.setNumRows(restoredRows.length);
    grid.updateRows(0, restoredRows);
  }

  const runSearch = async () => {
    const term = query().trim();
    if (!term) {
      setStatus("Escribe el nombre de una película, serie o anime.");
      return;
    }
    setStatus("Buscando en " + catalogProviders.list().map(provider => provider.name).join(", ") + "...");
    setCount(0);
    cachedSearchResults = [];
    grid.setNumRows(1);
    grid.updateRows(0, [[]]);
    try {
      await ensureImportedProvidersLoaded();
      const results = await catalogProviders.search(term);
      const unique = new Map<string, MediaCard>();
      for (const item of results) {
        const key = `${item.providerId ?? ""}:${item.id}`;
        if (!unique.has(key)) unique.set(key, item);
      }
      const cards = [...unique.values()].map(toTitle);
      cachedSearchResults = cards;
      const resultRows = makeSearchRows(cards);
      grid.setNumRows(resultRows.length);
      grid.updateRows(0, resultRows);
      setCount(cards.length);
      const failures = catalogProviders.getSearchErrors();
      setStatus(cards.length
        ? `${cards.length} resultados · ${failures.length ? "Fallos: " + failures.join(" | ") : "Proveedores consultados: " + catalogProviders.list().map(provider => provider.name).join(", ")}`
        : `Sin resultados. ${failures.length ? "Fallos: " + failures.join(" | ") : "Se consultaron: " + catalogProviders.list().map(provider => provider.name).join(", ")}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo completar la búsqueda.");
    }
  };

  const openKeyboard = () => {
    setCloseKeyboard(false);
    setShowKeyboard(true);
  };

  return (
    <group>
      <label text="BUSCAR CONTENIDO" color="0xF4F7FCFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 58]} text="Una búsqueda. Todos tus catálogos conectados." color="0xA5BDB4FF" width={1300} height={34} />
      <group translation={[0, 112]}>
        <rectangle width={1370} height={112} color="0x102A23FF" effect={<effect borderRadius={18} />} />
        <rectangle width={5} height={112} color="0x64D6A8FF" effect={<effect borderRadius={2} />} />
        <label translation={[24, 12]} text={query() ? "CONSULTA ACTUAL" : "ENCUENTRA TU PRÓXIMA PELÍCULA O SERIE"} color="0x78DFAEFF" width={760} height={26} font="font:SmallBoldSystemFont" />
        <label translation={[24, 48]} text={query() || "Pulsa el botón para escribir un título"} color="0xF4F7FCFF" width={760} height={38} font="font:MediumBoldSystemFont" />
        <group translation={[900, 20]}>
          <FocusActionButton label={SEARCH_GLYPH + "  BUSCAR TÍTULO"} focusId={props.initialFocusId} onSelect={openKeyboard} width={420} />
        </group>
      </group>
      <label translation={[0, 246]} text={status()} color="0xA5A5ADFF" width={1370} height={38} />
      {count() > 0 ? grid.element : null}
      {showKeyboard() ? (
        <StandardKeyboardDialog
          id="cloudstream-search-keyboard"
          title="Buscar contenido"
          message={["Escribe el título de una película, serie o anime."]}
          keyboardDomain="generic"
          text={query()}
          onText={(value: string) => setQuery(value)}
          buttons={["Buscar", "Cancelar"]}
          close={closeKeyboard()}
          onButtonSelected={(index: number) => {
            if (index === 0) void runSearch();
            setCloseKeyboard(true);
          }}
          onWasClosed={() => {
            setShowKeyboard(false);
            setCloseKeyboard(false);
          }}
        />
      ) : null}
    </group>
  );
}

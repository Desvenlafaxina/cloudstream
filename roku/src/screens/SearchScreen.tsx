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

const searchGridFocusId = {};
const accents = ["0x253C63FF", "0x60334FFF", "0x31564FFF", "0x66452FFF", "0x343B68FF"];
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
  };
}

export function SearchScreen(props: {
  initialFocusId: object;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
}) {
  const { focusedId } = useFocusActions();
  let searchSequence = 0;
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
    translation: [0, 340],
    width: 1370,
    height: 620,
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
    const sequence = ++searchSequence;
    setStatus("Buscando en " + catalogProviders.list().map(provider => provider.name).join(", ") + "...");
    setCount(0);
    cachedSearchResults = [];
    grid.setNumRows(1);
    grid.updateRows(0, [[]]);
    const publishResults = (items: MediaCard[]) => {
      if (sequence !== searchSequence) return;
      const unique = new Map<string, MediaCard>();
      for (const item of items) {
        const key = `${item.providerId ?? ""}:${item.id}`;
        if (!unique.has(key)) unique.set(key, item);
      }
      const cards = [...unique.values()].map(toTitle);
      cachedSearchResults = cards;
      const rows = makeSearchRows(cards);
      grid.setNumRows(rows.length);
      grid.updateRows(0, rows);
      setCount(cards.length);
      if (cards.length) setStatus(`${cards.length} resultados parciales · consultando otros catálogos…`);
    };
    try {
      await ensureImportedProvidersLoaded();
      if (sequence !== searchSequence) return;
      const results = await catalogProviders.search(term, undefined, publishResults);
      if (sequence !== searchSequence) return;
      publishResults(results);
      const failures = catalogProviders.getSearchErrors();
      const cards = cachedSearchResults;
      setStatus(cards.length
        ? `${cards.length} resultados · ${failures.length ? "Fallos: " + failures.join(" | ") : "Proveedores consultados: " + catalogProviders.list().map(provider => provider.name).join(", ")}`
        : `Sin resultados. ${failures.length ? "Fallos: " + failures.join(" | ") : "Se consultaron: " + catalogProviders.list().map(provider => provider.name).join(", ")}`);
    } catch (error) {
      if (sequence === searchSequence) setStatus(error instanceof Error ? error.message : "No se pudo completar la búsqueda.");
    }
  };

  const openKeyboard = () => {
    setCloseKeyboard(false);
    setShowKeyboard(true);
  };

  return (
    <group>
      <label text="BUSCAR" color="0xFFFFFFFF" width={900} height={56} font="font:LargeBoldSystemFont" />
      <label translation={[0, 54]} text="Encuentra películas, series y anime en todos tus catálogos." color="0x92929AFF" width={1300} height={30} />
      <group translation={[0, 108]}>
        <rectangle width={1370} height={118} color="0x18181EFF" effect={<effect borderRadius={14} />} />
        <rectangle width={7} height={118} color="0xE50914FF" />
        <label translation={[28, 16]} text="¿QUÉ TE GUSTARÍA VER?" color="0xFF737BFF" width={650} height={24} font="font:SmallBoldSystemFont" />
        <label translation={[28, 52]} text={query() || "Escribe el título de una película, serie o anime"} color={query() ? "0xFFFFFFFF" : "0x85858DFF"} width={820} height={42} font="font:MediumBoldSystemFont" />
        <group translation={[920, 22]}>
          <FocusActionButton label="⌕  ABRIR TECLADO" focusId={props.initialFocusId} onSelect={openKeyboard} width={400} />
        </group>
      </group>
      <group translation={[0, 244]}>
        <label text={count() ? "RESULTADOS  ·  " + count() : "RESULTADOS"} color="0xFFFFFFFF" width={900} height={30} font="font:MediumBoldSystemFont" />
        <label translation={[0, 34]} text={status()} color="0xA5A5ADFF" width={1370} height={42} />
      </group>
      {count() > 0 ? grid.element : (
        <group translation={[0, 340]}>
          <rectangle width={1370} height={220} color="0x141419FF" effect={<effect borderRadius={14} />} />
          <label translation={[36, 48]} text={query() ? "No hay resultados para esta búsqueda" : "Tu próxima película está a una búsqueda de distancia"} color="0xE4E4E8FF" width={1260} height={42} font="font:MediumBoldSystemFont" />
          <label translation={[36, 104]} text={query() ? "Prueba con otro título o revisa los proveedores conectados." : "Pulsa «Abrir teclado» para empezar."} color="0x92929AFF" width={1260} height={34} />
        </group>
      )}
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

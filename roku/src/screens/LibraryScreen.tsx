import { createFlexGrid, fixedFocusStrategy, floatingFocusYStrategy, Position } from "@roku-sdk/flex-grid";
import { FocusBoundary, useFocusActions, onPress } from "@roku-sdk/navigation";
import { createSignal, onMount } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import type { MediaCard } from "../domain/media";
import { PosterCard } from "../components/PosterCard";
import { FocusActionButton } from "../components/FocusActionButton";
import { AppRepository, RokuRegistryStorage } from "../services/storage";

const repository = new AppRepository(new RokuRegistryStorage());
const tabRegionId = {};
const gridFocusId = {};
const tabFocusIds = [{}, {}];

function toTitle(item: MediaCard, index: number): DemoTitle {
  const kind = item.type === "movie" ? "Película" : item.type === "series" ? "Serie" : item.type === "anime" ? "Anime" : "Vídeo";
  return {
    ...item,
    subtitle: [kind, item.year ? String(item.year) : ""].filter(Boolean).join(" · "),
    accent: "0x174A3BFF",
    rowTitle: "Mi biblioteca",
    rank: index + 1,
  };
}
function makeRows(items: DemoTitle[]): DemoTitle[][] {
  const rows: DemoTitle[][] = [];
  for (let i = 0; i < items.length; i += 5) rows.push(items.slice(i, i + 5));
  return rows.length ? rows : [[]];
}

export function LibraryScreen(props: {
  initialFocusId: object;
  initialTab?: "favorites" | "history";
  onBack: () => void;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
}) {
  const { focusedId, setFocus } = useFocusActions();
  const [favorites, setFavorites] = createSignal<DemoTitle[]>([]);
  const [history, setHistory] = createSignal<DemoTitle[]>([]);
  const [activeTab, setActiveTab] = createSignal<"favorites" | "history">("favorites");
  const [status, setStatus] = createSignal("Cargando tu biblioteca…");
  const [loaded, setLoaded] = createSignal(false);
  const gridFocused = () => focusedId() === gridFocusId;
  const grid = createFlexGrid<DemoTitle>({
    numRows: 1,
    numCols: 5,
    cellSize: [250, 310],
    cellSpacing: [20, 22],
    translation: [0, 260],
    width: 1370,
    height: 650,
    focusId: gridFocusId,
    declineUnhandledNavigation: true,
    initialFocus: [0, 0],
    focus: {
      horizontal: { strategy: fixedFocusStrategy, options: { focusOffset: 12 } },
      vertical: { strategy: floatingFocusYStrategy, options: { focusOffset: 10 } },
    },
    getCellComponent: () => PosterCard,
    onEdgeReached: edge => { if (edge === Position.Top) setFocus(tabRegionId); },
    onItemSelected: (row, column, item) => {
      if (!item) return false;
      props.onOpen(item, row, column);
      return true;
    },
  });

  const currentItems = () => activeTab() === "favorites" ? favorites() : history();
  const applyTab = (tab: "favorites" | "history") => {
    setActiveTab(tab);
    const items = tab === "favorites" ? favorites() : history();
    const rows = makeRows(items);
    grid.setNumRows(rows.length);
    grid.updateRows(0, rows);
    setStatus(items.length
      ? (tab === "favorites" ? "Títulos guardados en Mi lista." : "Títulos que has abierto recientemente.")
      : (tab === "favorites" ? "Todavía no has guardado títulos. Abre una ficha y pulsa MI LISTA." : "Cuando reproduzcas algo, aparecerá aquí para continuar viéndolo."));
  };

  onMount(() => {
    void Promise.all([repository.getFavorites(), repository.getHistory()]).then(([saved, recent]) => {
      setFavorites(saved.map(toTitle));
      setHistory(recent.map(toTitle));
      setLoaded(true);
      const initial = props.initialTab ?? (saved.length ? "favorites" : "history");
      applyTab(initial);
    }).catch(error => {
      setLoaded(true);
      setStatus(error instanceof Error ? error.message : "No se pudo cargar tu biblioteca.");
    });
  });

  return (
    <group>
      <label text={activeTab() === "favorites" ? "MI LISTA" : "SEGUIR VIENDO"} color="0xF4F7FCFF" width={800} height={58} font="font:LargeBoldSystemFont" />
      <group translation={[1050, 0]}>
        <FocusActionButton label="VOLVER AL INICIO" focusId={props.initialFocusId} onSelect={props.onBack} width={300} />
      </group>
      <label translation={[0, 58]} text={activeTab() === "favorites" ? "Tus títulos guardados para volver cuando quieras." : "Retoma tus reproducciones desde donde las dejaste."} color="0xA5BDB4FF" width={1300} height={34} />
      <rectangle translation={[-4, 108]} width={1370} height={76} color="0x102A23FF" effect={<effect borderRadius={18} />} />
      <FocusBoundary focusId={tabRegionId} navigation="horizontal" initialFocus={tabFocusIds[0]} rememberLastFocus={true}
        onUnhandledKey={{ down: onPress(() => setFocus(gridFocusId)) }}>
        <group translation={[18, 122]}>
          <FocusActionButton label={"MI LISTA  (" + favorites().length + ")"} focusId={tabFocusIds[0]} active={activeTab() === "favorites"} onSelect={() => applyTab("favorites")} width={310} compact={true} />
          <group translation={[330, 0]}>
            <FocusActionButton label={"SEGUIR VIENDO  (" + history().length + ")"} focusId={tabFocusIds[1]} active={activeTab() === "history"} onSelect={() => applyTab("history")} width={360} compact={true} />
          </group>
        </group>
      </FocusBoundary>
      <label translation={[0, 204]} text={activeTab() === "favorites" ? "TUS FAVORITOS" : "REPRODUCCIONES RECIENTES"} color="0x64D6A8FF" width={900} height={30} font="font:MediumBoldSystemFont" />
      <label translation={[0, 236]} text={loaded() ? status() : "Cargando…"} color="0xA5BDB4FF" width={1300} height={28} />
      {currentItems().length ? grid.element : (
        <group translation={[0, 300]}>
          <rectangle width={1370} height={210} color="0x102A23FF" effect={<effect borderRadius={22} />} />
          <label translation={[32, 32]} text={activeTab() === "favorites" ? "TU LISTA ESTÁ ESPERÁNDOTE" : "TODAVÍA NO HAY NADA QUE CONTINUAR"} color="0xE8F5EFFF" width={1100} height={44} font="font:LargeBoldSystemFont" />
          <label translation={[32, 92]} text={status()} color="0xA5BDB4FF" width={1240} height={54} />
        </group>
      )}
    </group>
  );
}

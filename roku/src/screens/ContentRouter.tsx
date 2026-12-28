import { FocusBoundary } from "@roku-sdk/navigation";
import { Show } from "@roku-sdk/solid";
import type { AppSection } from "../components/SideMenu";
import type { DemoTitle } from "../domain/demo-catalog";
import { HomeScreen, homeCategoryFocusRegionId } from "./HomeScreen";
import { SearchScreen } from "./SearchScreen";
import { DetailScreen } from "./DetailScreen";
import { PlayerScreen } from "./PlayerScreen";
import { LibraryScreen } from "./LibraryScreen";
import { ExtensionsScreen } from "./ExtensionsScreen";
import { SettingsScreen } from "./SettingsScreen";

export type Route =
  | { name: AppSection }
  | { name: "detail"; item: DemoTitle }
  | { name: "player"; item: DemoTitle };

export function ContentRouter(props: {
  regionId: object;
  gridFocusId: object;
  screenFocusId: object;
  route: Route;
  sidebarExpanded: boolean;
  restoreRow: number;
  restoreColumn: number;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
  onBack: () => void;
  onPlayer: (sourceIndex: number) => void;
  onSelectEpisode: (episodeId: string) => void;
}) {
  const routedItem = "item" in props.route ? props.route.item : undefined;
  return (
    <group translation={[props.sidebarExpanded ? 335 : 120, 42]} clippingRect={[0, 0, props.sidebarExpanded ? 1545 : 1760, 1000]}>
      <FocusBoundary focusId={props.regionId} initialFocus={(props.route.name === "Inicio" || props.route.name === "Catálogo General") ? homeCategoryFocusRegionId : props.screenFocusId} navigation="vertical" rememberLastFocus={true}>
        {(props.route.name === "Inicio" || props.route.name === "Catálogo General") ? (
          <HomeScreen
            gridFocusId={props.gridFocusId}
            restoreRow={props.restoreRow}
            restoreColumn={props.restoreColumn}
            onOpen={props.onOpen}
            initialCategory={props.route.name === "Catálogo General" ? "CatalogoGeneral" : "Inicio"}
          />
        ) : props.route.name === "Buscar" ? (
          <SearchScreen initialFocusId={props.screenFocusId} onOpen={props.onOpen} />
        ) : props.route.name === "Mi lista" || props.route.name === "Seguir viendo" ? (
          <LibraryScreen initialFocusId={props.screenFocusId} initialTab={props.route.name === "Mi lista" ? "favorites" : "history"} onBack={props.onBack} onOpen={props.onOpen} />
        ) : props.route.name === "Extensiones" ? (
          <ExtensionsScreen initialFocusId={props.screenFocusId} />
        ) : props.route.name === "Ajustes" ? (
          <SettingsScreen initialFocusId={props.screenFocusId} onBack={props.onBack} />
        ) : props.route.name === "detail" ? (
          <Show when={props.route.item.playbackStatus ?? "none"} keyed>
            {(_status) => (
              <DetailScreen
                item={(props.route as Extract<Route, { name: "detail" }>).item}
                initialFocusId={props.screenFocusId}
                onPlayRoute={props.onPlayer}
                onSelectEpisode={props.onSelectEpisode}
                onReturn={props.onBack}
              />
            )}
          </Show>
        ) : (
          <PlayerScreen item={routedItem!} onReturn={props.onBack} initialFocusId={props.screenFocusId} />
        )}
      </FocusBoundary>
    </group>
  );
}

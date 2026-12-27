import { FocusBoundary } from "@roku-sdk/navigation";
import type { AppSection } from "../components/SideMenu";
import type { DemoTitle } from "../domain/demo-catalog";
import { HomeScreen } from "./HomeScreen";
import { SearchScreen } from "./SearchScreen";
import { DetailScreen } from "./DetailScreen";
import { PlayerScreen } from "./PlayerScreen";
import { LibraryScreen } from "./LibraryScreen";
import { ExtensionsScreen } from "./ExtensionsScreen";
import { SettingsScreen } from "./SettingsScreen";
import { FocusActionButton } from "../components/FocusActionButton";

export type Route =
  | { name: AppSection }
  | { name: "detail"; item: DemoTitle }
  | { name: "player"; item: DemoTitle };

export function ContentRouter(props: {
  regionId: object;
  gridFocusId: object;
  route: Route;
  restoreRow: number;
  restoreColumn: number;
  onOpen: (item: DemoTitle, row: number, column: number) => void;
  onBack: () => void;
  onPlayer: () => void;
}) {
  return (
    <group translation={[390, 92]}>
      <FocusBoundary focusId={props.regionId} navigation="vertical" rememberLastFocus={true}>
        {props.route.name === "Inicio" ? (
          <HomeScreen
            gridFocusId={props.gridFocusId}
            restoreRow={props.restoreRow}
            restoreColumn={props.restoreColumn}
            onOpen={props.onOpen}
          />
        ) : props.route.name === "Buscar" ? (
          <SearchScreen />
        ) : props.route.name === "Mi biblioteca" ? (
          <LibraryScreen />
        ) : props.route.name === "Extensiones" ? (
          <ExtensionsScreen />
        ) : props.route.name === "Ajustes" ? (
          <SettingsScreen />
        ) : props.route.name === "detail" ? (
          <DetailScreen
            item={props.route.item}
            onPlayRoute={props.onPlayer}
            onReturn={props.onBack}
          />
        ) : (
          <PlayerScreen onReturn={props.onBack} />
        )}
      </FocusBoundary>
    </group>
  );
}

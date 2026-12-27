import { FieldType, defineAnchorNode, type AnchorNodeImplementation } from "@roku-sdk/rsg-ts";
import type { RemoteKeyEvent } from "@roku-sdk/interfaces";
import { createSignal } from "@roku-sdk/solid";
import { RootFocusBoundary, onPress } from "@roku-sdk/navigation";
import { SideMenu, type AppSection } from "./SideMenu";
import { ContentRouter, type Route } from "../screens/ContentRouter";
import { PlayerScreen } from "../screens/PlayerScreen";
import type { DemoTitle } from "../domain/demo-catalog";

const menuRegionId = {};
const contentRegionId = {};
const gridFocusId = {};
const screenFocusId = {};
const menuItemIds = [{}, {}, {}, {}, {}];

const CloudStreamAppDescriptor = {
  componentName: "CloudStreamApp",
  extends: "FocusBoundaryBase" as const,
  inputFields: {
    keyEvent: FieldType.Object(),
    focusActive: FieldType.Boolean(true),
  },
  outputFields: { handledKeys: FieldType.Object() },
};

const CloudStreamApp: AnchorNodeImplementation<typeof CloudStreamAppDescriptor> = (inputs, outputs) => {
  const [routeStack, setRouteStack] = createSignal<Route[]>([{ name: "Inicio" }]);
  const [restoreRow, setRestoreRow] = createSignal(0);
  const [restoreColumn, setRestoreColumn] = createSignal(0);
  const currentRoute = () => routeStack()[routeStack().length - 1] ?? { name: "Inicio" as const };
  const activeSection = (): AppSection => {
    const route = currentRoute();
    if (route.name === "detail" || route.name === "player") return "Inicio";
    return route.name;
  };
  const selectSection = (section: AppSection) => setRouteStack([{ name: section }]);
  const openDetail = (item: DemoTitle, row: number, column: number) => {
    setRestoreRow(row);
    setRestoreColumn(column);
    setRouteStack(stack => [...stack, { name: "detail", item }]);
  };
  const openPlayer = () => {
    const route = currentRoute();
    if (route.name === "detail") setRouteStack(stack => [...stack, { name: "player", item: route.item }]);
  };
  const canGoBack = () => {
    const stack = routeStack();
    return stack.length > 1 || stack[0]?.name !== "Inicio";
  };
  const goBack = () => setRouteStack(stack => {
    if (stack.length > 1) return stack.slice(0, -1);
    if (stack[0]?.name !== "Inicio") return [{ name: "Inicio" }];
    return stack;
  });

  return (
    <RootFocusBoundary
      keyEvent={inputs.keyEvent as RemoteKeyEvent | null}
      focusActive={inputs.focusActive as boolean}
      setHandledKeys={outputs.handledKeys}
      initialFocus={menuRegionId}
      navigation="horizontal"
      onUnhandledKey={canGoBack() ? { back: onPress(goBack) } : {}}
    >
      {currentRoute().name === "player" ? (
        <PlayerScreen item={(currentRoute() as Extract<Route, { name: "player" }>).item} onReturn={goBack} initialFocusId={screenFocusId} />
      ) : (
        <>
          <rectangle color="0x10131DFF" width={1920} height={1080} />
          <rectangle translation={[360, 0]} width={2} height={1080} color="0x2B3040FF" />
          <SideMenu regionId={menuRegionId} itemIds={menuItemIds} active={activeSection()} onSelect={selectSection} />
          <ContentRouter
            regionId={contentRegionId}
            gridFocusId={gridFocusId}
            screenFocusId={screenFocusId}
            route={currentRoute()}
            restoreRow={restoreRow()}
            restoreColumn={restoreColumn()}
            onOpen={openDetail}
            onBack={goBack}
            onPlayer={openPlayer}
          />
        </>
      )}
    </RootFocusBoundary>
  );
};

export default defineAnchorNode(CloudStreamAppDescriptor, CloudStreamApp);

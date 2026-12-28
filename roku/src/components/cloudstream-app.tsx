import { FieldType, defineAnchorNode, type AnchorNodeImplementation } from "@roku-sdk/rsg-ts";
import type { RemoteKeyEvent } from "@roku-sdk/interfaces";
import { createSignal } from "@roku-sdk/solid";
import { RootFocusBoundary, onPress } from "@roku-sdk/navigation";
import { SideMenu, type AppSection } from "./SideMenu";
import { ContentRouter, type Route } from "../screens/ContentRouter";
import { PlayerScreen } from "../screens/PlayerScreen";
import type { DemoTitle } from "../domain/demo-catalog";
import { catalogProviders, ensureImportedProvidersLoaded } from "../services/catalog-service";
import { isRokuPlayableSource } from "../domain/stream-format";
import { sourceResolver } from "../services/source-resolver";
import { AppRepository, RokuRegistryStorage } from "../services/storage";

const menuRegionId = {};
const contentRegionId = {};
const gridFocusId = {};
const screenFocusId = {};
const menuItemIds = [{}, {}, {}, {}, {}, {}, {}, {}];
const appRepository = new AppRepository(new RokuRegistryStorage());

const CloudStreamAppDescriptor = {
  componentName: "CloudStreamApp",
  extends: "FocusBoundaryBase" as const,
  inputFields: {
    keyEvent: FieldType.Object(),
    focusActive: FieldType.Boolean(true),
  },
  outputFields: { handledKeys: FieldType.Object() },
};

// StreamBox visual shell: deep-green surfaces with restrained mint accents.
const CloudStreamApp: AnchorNodeImplementation<typeof CloudStreamAppDescriptor> = (inputs, outputs) => {
  const [routeStack, setRouteStack] = createSignal<Route[]>([{ name: "Inicio" }]);
  const [restoreRow, setRestoreRow] = createSignal(0);
  const [restoreColumn, setRestoreColumn] = createSignal(0);
  const [sidebarExpanded, setSidebarExpanded] = createSignal(true);
  const currentRoute = () => routeStack()[routeStack().length - 1] ?? { name: "Inicio" as const };
  const activeSection = (): AppSection => {
    const route = currentRoute();
    if (route.name === "detail" || route.name === "player") return "Inicio";
    return route.name;
  };
  const selectSection = (section: AppSection) => setRouteStack([{ name: section }]);
  const updateDetailItem = (itemId: string, update: (item: DemoTitle) => DemoTitle) => {
    setRouteStack(stack => stack.map(route =>
      route.name === "detail" && route.item.id === itemId
        ? { ...route, item: update(route.item) }
        : route
    ));
  };
  const resolveForEpisode = async (item: DemoTitle, episodeId?: string) => {
    await ensureImportedProvidersLoaded();
    const providers = catalogProviders.getAll();
    const resolution = await sourceResolver.resolve(item, providers, episodeId);
    const playableSources = resolution.sources;
    const diagnostic = playableSources.length ? undefined
      : resolution.errors.length
        ? resolution.errors.slice(0, 3).join(" | ").slice(0, 240)
        : resolution.rejected.length
          ? resolution.rejected.slice(0, 2).map(source => source.label + ": " + source.reason).join(" | ").slice(0, 240)
          : "Ningún proveedor devolvió una fuente reproducible. Revisa los diagnósticos del proveedor para conocer el motivo.";
    updateDetailItem(item.id, current => ({
      ...current,
      selectedEpisodeId: episodeId,
      playbackSources: playableSources,
      playbackStatus: playableSources.length ? "ready" : "unavailable",
      playbackError: diagnostic,
    }));
  };
  const openDetail = (item: DemoTitle, row: number, column: number) => {
    setRestoreRow(row);
    setRestoreColumn(column);
    const canLookupSource = !!item.providerId || ["movie", "series", "anime"].includes(item.type);
    const detailItem: DemoTitle = {
      ...item,
      episodes: [],
      selectedEpisodeId: undefined,
      playbackSources: [],
      playbackStatus: canLookupSource ? "loading" : "unavailable",
      playbackError: undefined,
    };
    setRouteStack(stack => [...stack, { name: "detail", item: detailItem }]);
    if (!canLookupSource) return;
    void (async () => {
      try {
        await ensureImportedProvidersLoaded();
        const provider = item.providerId ? catalogProviders.get(item.providerId) : undefined;
        let episodes = [] as NonNullable<DemoTitle["episodes"]>;
        if (provider && (item.type === "anime" || item.type === "series")) {
          try { episodes = await provider.getEpisodes(item.id); }
          catch (error) { console.warn("Could not load provider episodes", error); }
        }
        const selectedEpisodeId = episodes[0]?.id;
        updateDetailItem(item.id, current => ({ ...current, episodes, selectedEpisodeId }));
        await resolveForEpisode({ ...detailItem, episodes }, selectedEpisodeId);
      } catch (error) {
        updateDetailItem(item.id, current => ({
          ...current,
          playbackSources: [],
          playbackStatus: "unavailable",
          playbackError: error instanceof Error ? error.message : "No se pudo consultar una fuente de reproducción.",
        }));
      }
    })();
  };
  const selectEpisode = (episodeId: string) => {
    const route = currentRoute();
    if (route.name !== "detail") return;
    const item = route.item;
    updateDetailItem(item.id, current => ({
      ...current,
      selectedEpisodeId: episodeId,
      playbackSources: [],
      playbackStatus: "loading",
      playbackError: undefined,
    }));
    void resolveForEpisode({ ...item, playbackSources: [], playbackStatus: "loading" }, episodeId);
  };
  const openPlayer = (sourceIndex: number) => {
    const route = currentRoute();
    if (route.name === "detail" && route.item.playbackSources?.some(isRokuPlayableSource)) {
      const sources = route.item.playbackSources ?? [];
      const selected = sources[sourceIndex];
      if (selected) {
        void appRepository.addHistory(route.item).catch(error => console.warn("Could not update continue-watching list", error));
        const orderedItem = { ...route.item, playbackSources: [selected, ...sources.filter((_, index) => index !== sourceIndex)] };
        setRouteStack(stack => [...stack, { name: "player", item: orderedItem }]);
      }
    }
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
          <rectangle color="0x071A18FF" width={1920} height={1080} />
          <rectangle translation={[0, 0]} width={1920} height={1080} color="0x0D211EFF" />
          <SideMenu regionId={menuRegionId} itemIds={menuItemIds} active={activeSection()} expanded={sidebarExpanded()} onSelect={selectSection} onToggle={() => setSidebarExpanded(value => !value)} />
          <ContentRouter
            regionId={contentRegionId}
            gridFocusId={gridFocusId}
            screenFocusId={screenFocusId}
            route={currentRoute()}
            sidebarExpanded={sidebarExpanded()}
            restoreRow={restoreRow()}
            restoreColumn={restoreColumn()}
            onOpen={openDetail}
            onBack={goBack}
            onPlayer={openPlayer}
            onSelectEpisode={selectEpisode}
          />
        </>
      )}
    </RootFocusBoundary>
  );
};

export default defineAnchorNode(CloudStreamAppDescriptor, CloudStreamApp);

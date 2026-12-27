import { FieldType, defineAnchorNode, type AnchorNodeImplementation } from "@roku-sdk/rsg-ts";
import type { RemoteKeyEvent } from "@roku-sdk/interfaces";
import { createSignal } from "@roku-sdk/solid";
import { RootFocusBoundary, onPress } from "@roku-sdk/navigation";
import { SideMenu, type AppSection } from "./SideMenu";
import { ContentRouter, type Route } from "../screens/ContentRouter";
import { PlayerScreen } from "../screens/PlayerScreen";
import type { DemoTitle } from "../domain/demo-catalog";
import type { PlaybackSource } from "../domain/media";
import { catalogProviders, ensureImportedProvidersLoaded } from "../services/catalog-service";
import { isRokuPlayableSource, validatePlaybackSource } from "../domain/stream-format";

async function withLookupTimeout<T>(work: Promise<T>, providerName: string, timeoutMs = 12000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(providerName + ": tiempo de espera agotado al buscar fuentes.")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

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
  const updateDetailItem = (itemId: string, update: (item: DemoTitle) => DemoTitle) => {
    setRouteStack(stack => stack.map(route =>
      route.name === "detail" && route.item.id === itemId
        ? { ...route, item: update(route.item) }
        : route
    ));
  };
  const openDetail = (item: DemoTitle, row: number, column: number) => {
    setRestoreRow(row);
    setRestoreColumn(column);
    const directProvider = !!item.providerId;
    const canLookupSource = directProvider || ["movie", "series", "anime"].includes(item.type);
    const detailItem: DemoTitle = {
      ...item,
      playbackSources: [],
      playbackStatus: canLookupSource ? "loading" : "unavailable",
      playbackError: undefined,
    };
    setRouteStack(stack => [...stack, { name: "detail", item: detailItem }]);
    if (!canLookupSource) return;

    void (async () => {
      try {
        await ensureImportedProvidersLoaded();
        let sources: PlaybackSource[] = [];
        const lookupErrors: string[] = [];
        const provider = catalogProviders.get(item.providerId ?? "");
        if (provider) {
          try {
            sources = await withLookupTimeout(provider.getPlaybackSources(item.id), provider.name);
          } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            lookupErrors.push(provider.name + ": " + detail);
            console.warn("Direct provider source lookup failed", item.providerId, error);
          }
        } else if (item.providerId) {
          lookupErrors.push("No está instalado el proveedor " + item.providerId + ".");
        }

        // Fall back whenever the direct provider did not return a source Roku can use.
        // A non-empty list may still contain expired URLs or unsupported formats.
        // Catalog cards can also carry a missing or stale provider ID.
        if (!sources.some(isRokuPlayableSource)) {
          const titleProviders = catalogProviders.getAll().filter(candidate => candidate.findSourcesForTitle);
          const providerResults = await Promise.allSettled(
            titleProviders.map(async candidate => ({
              name: candidate.name,
              sources: await withLookupTimeout(candidate.findSourcesForTitle!(item.title, item.year), candidate.name),
            }))
          );
          for (let index = 0; index < providerResults.length; index++) {
            const result = providerResults[index];
            const candidate = titleProviders[index];
            if (result.status === "fulfilled") {
              sources.push(...result.value.sources);
              const providerDiagnostics = candidate.getLastLookupErrors?.() ?? [];
              lookupErrors.push(...providerDiagnostics.map(message => candidate.name + ": " + message));
            } else {
              const detail = result.reason instanceof Error ? result.reason.message : String(result.reason);
              lookupErrors.push(candidate.name + ": " + detail);
            }
          }
        }
        // Merge duplicate links returned by direct and title-based lookups without
        // discarding provider labels for genuinely distinct alternatives.
        const uniqueSources = [...new Map(sources.map(source => [`${source.url}|${JSON.stringify(source.headers ?? {})}`, source])).values()];
        const rejectedSources = uniqueSources.filter(source => validatePlaybackSource(source).length > 0);
        const playableSources = uniqueSources.filter(isRokuPlayableSource);
        const diagnostic = playableSources.length ? undefined
          : lookupErrors.length
            ? lookupErrors.slice(0, 3).join(" | ").slice(0, 240)
            : rejectedSources.length
              ? rejectedSources.slice(0, 2).map(source => {
                  const reasons = validatePlaybackSource(source);
                  return source.label + ": " + (reasons.length ? reasons.join(" ") : "formato no admitido");
                }).join(" | ").slice(0, 240)
              : "Los proveedores consultados no encontraron fuentes para este título.";
        updateDetailItem(item.id, current => ({
          ...current,
          // Keep raw results so the detail screen can distinguish an empty lookup\n          // from sources rejected by URL/format validation. The UI filters before playback.\n          playbackSources: uniqueSources,
          playbackStatus: playableSources.length ? "ready" : "unavailable",
          playbackError: diagnostic,
        }));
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
  const openPlayer = (sourceIndex: number) => {
    const route = currentRoute();
    if (route.name === "detail" && route.item.playbackSources?.some(isRokuPlayableSource)) {
      const sources = route.item.playbackSources ?? [];
      const selected = sources[sourceIndex];
      if (selected) {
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

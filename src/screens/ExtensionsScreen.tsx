import { createSignal, onMount } from "@roku-sdk/solid";
import { StandardKeyboardDialog } from "@roku-sdk/components";
import { getRegistry } from "@roku-sdk/runtime/registry";
import { FocusActionButton } from "../components/FocusActionButton";
import { fetchRepository, fetchExtensionProviderConfig, normalizeRepositoryUrl, type RokuExtensionRepository, type RokuExtensionEntry } from "../services/extension-repository";
import { importAndroidCloudStreamRepository, type RokuConversionReport } from "../services/android-cloudstream-repo";
import { catalogProviders, persistImportedProviders } from "../services/catalog-service";
import { getImportedProviderConfigs } from "../services/provider-config-store";
import { analyzeAndroidCloudStreamPlugin, type AndroidPluginAnalysis } from "../services/android-plugin-analyzer";

const registrySection = "cloudstream-repositories";
const registryKey = "urls";
const CATALOGO_GENERAL_CS3_URL = "https://raw.githubusercontent.com/redblacker8/storm-ext/6d7623cf12c4b2946946c234ab2db1b071b7db2a/CatalogoGeneral.cs3";
const PAGE_SIZE = 3;
const ANDROID_PAGE_SIZE = 3;

const builtInDemoRepository: RokuExtensionRepository = {
  name: "StreamBox · Contenido abierto",
  url: "https://raw.githubusercontent.com/Desvenlafaxina/cloudstream/fix/roku-v1/roku/repository-demo/index.json",
  extensions: [{
    id: "bbb-open-movie",
    name: "Cine abierto · Blender",
    description: "Catálogo de demostración con contenido autorizado y prueba MP4.",
    version: "1.0.0",
    providerType: "json-api",
    manifestUrl: "https://raw.githubusercontent.com/Desvenlafaxina/cloudstream/fix/roku-v1/roku/repository-demo/big-buck-bunny.json",
  }],
};

export function ExtensionsScreen(props: { initialFocusId: object }) {
  const [repositories, setRepositories] = createSignal<RokuExtensionRepository[]>([builtInDemoRepository]);
  const [installedIds, setInstalledIds] = createSignal<string[]>([]);
  const [showKeyboard, setShowKeyboard] = createSignal(false);
  const [inputUrl, setInputUrl] = createSignal("");
  const [status, setStatus] = createSignal("El repositorio de demostración está listo para instalar.");
  const [busyId, setBusyId] = createSignal("");
  const [inputMode, setInputMode] = createSignal<"roku" | "android" | "analyze">("roku");
  const [importReport, setImportReport] = createSignal<RokuConversionReport | null>(null);
  const [showNativePorts, setShowNativePorts] = createSignal(false);
  const [pluginAnalysis, setPluginAnalysis] = createSignal<AndroidPluginAnalysis | null>(null);
  const [repoIndex, setRepoIndex] = createSignal(0);
  const [entryPage, setEntryPage] = createSignal(0);
  const [androidPage, setAndroidPage] = createSignal(0);

  const selectedRepository = () => repositories()[Math.min(repoIndex(), Math.max(0, repositories().length - 1))];
  const pageCount = () => Math.max(1, Math.ceil((selectedRepository()?.extensions.length ?? 0) / PAGE_SIZE));
  const visibleEntries = () => selectedRepository()?.extensions.slice(entryPage() * PAGE_SIZE, entryPage() * PAGE_SIZE + PAGE_SIZE) ?? [];
  const androidCatalogPlugins = () => importReport()?.plugins.filter(plugin =>
    plugin.status === 1 &&
    (plugin.tvTypes ?? []).some(type => ["Movie", "TvSeries", "Anime", "Documentary"].includes(type)) &&
    !(plugin.tvTypes ?? []).includes("NSFW")
  ) ?? [];
  const visibleAndroidPlugins = () => androidCatalogPlugins().slice(androidPage() * ANDROID_PAGE_SIZE, androidPage() * ANDROID_PAGE_SIZE + ANDROID_PAGE_SIZE);
  const androidPageCount = () => Math.max(1, Math.ceil(androidCatalogPlugins().length / ANDROID_PAGE_SIZE));

  onMount(() => {
    void (async () => {
      try {
        const registry = await getRegistry();
        const saved = registry.create(registrySection).read(registryKey);
        const urls: string[] = saved ? JSON.parse(saved) as string[] : [];
        const loaded = await Promise.allSettled(urls.map(url => fetchRepository(url)));
        const valid = loaded.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
        setRepositories([builtInDemoRepository, ...valid.filter(repository => repository.url !== builtInDemoRepository.url)]);
        const configs = await getImportedProviderConfigs();
        setInstalledIds(configs.map(config => config.id));
        if (urls.length && valid.length < urls.length) setStatus("Algunos repos guardados no respondieron. Revisa sus direcciones.");
        else setStatus("Cargando el catálogo de extensiones Android…");
        void importAdamKnightRepo();
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "No se pudieron cargar los repositorios.");
      }
    })();
  });

  const persistRepositoryUrls = async (items: RokuExtensionRepository[]) => {
    const registry = await getRegistry();
    registry.create(registrySection).write(registryKey, JSON.stringify(items.filter(item => item.url !== builtInDemoRepository.url).map(item => item.url)));
    await registry.flush();
  };

  const importAdamKnightRepo = async () => {
    const url = "https://raw.githubusercontent.com/admknight/CloudstreamExtensions/refs/heads/master/repo.json";
    setBusyId("adam-knight");
    setImportReport(null);
    setPluginAnalysis(null);
    setAndroidPage(0);
    setStatus("Consultando Adam Knight Mega Repo y su catálogo publicado…");
    try {
      const report = await importAndroidCloudStreamRepository(url);
      if (report.convertedAdapters.length) {
        await persistImportedProviders(report.convertedAdapters.map(adapter => adapter.config));
        setInstalledIds(ids => [...new Set([...ids, ...report.convertedAdapters.map(adapter => adapter.config.id)])]);
      }
      setImportReport(report);
      setAndroidPage(0);
      setStatus("Adam Knight: " + report.plugins.length + " extensiones detectadas; " +
        report.convertedAdapters.length + " adaptadores Roku portables instalados. El resto requiere adaptación individual.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo consultar Adam Knight Mega Repo.");
    } finally {
      setBusyId("");
    }
  };

  const importAndroidRepo = async () => {
    let url: string;
    try { url = normalizeRepositoryUrl(inputUrl()); }
    catch (error) { setStatus(error instanceof Error ? error.message : "URL inválida."); return; }
    setBusyId("android");
    setImportReport(null);
    setPluginAnalysis(null);
    setStatus("Leyendo el índice Android y sus listas de plugins…");
    try {
      const report = await importAndroidCloudStreamRepository(url);
      if (report.convertedAdapters.length) {
        await persistImportedProviders(report.convertedAdapters.map(adapter => adapter.config));
        setInstalledIds(ids => [...new Set([...ids, ...report.convertedAdapters.map(adapter => adapter.config.id)])]);
      }
      setImportReport(report);
      setAndroidPage(0);
      const count = report.convertedAdapters.length;
      setStatus(count
        ? "Repo leído: " + report.plugins.length + " plugins; " + count + " adaptadores Roku instalados."
        : "Repo leído: " + report.plugins.length + " plugins. Ninguno incluye una API portable; requieren adaptación individual para Roku.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo importar el repositorio Android.");
    } finally {
      setBusyId("");
    }
  };

  const analyzePluginUrl = async (url: string) => {
    setBusyId("analyze");
    setPluginAnalysis(null);
    setStatus("Analizando el archivo .cs3 sin ejecutarlo…");
    try {
      const report = await analyzeAndroidCloudStreamPlugin(url);
      setPluginAnalysis(report);
      setStatus("Análisis terminado: " + report.fileName + " · complejidad " + report.complexity + ".");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo analizar el archivo .cs3.");
    } finally {
      setBusyId("");
    }
  };

  const analyzePlugin = async () => {
    let url: string;
    try { url = normalizeRepositoryUrl(inputUrl()); }
    catch (error) { setStatus(error instanceof Error ? error.message : "URL inválida."); return; }
    await analyzePluginUrl(url);
  };

  const addRepository = async () => {
    let url: string;
    try { url = normalizeRepositoryUrl(inputUrl()); }
    catch (error) { setStatus(error instanceof Error ? error.message : "URL inválida."); return; }
    if (repositories().some(repository => repository.url === url)) {
      setStatus("Ese repositorio ya está añadido.");
      return;
    }
    setBusyId("add");
    setStatus("Validando índice Roku…");
    try {
      // Do not silently treat a failed repository index or an Android .cs3 file
      // as an installable provider manifest. That produced dead entries before.
      const repository = await fetchRepository(url);
      if (!repository.extensions.length) throw new Error("El índice es válido, pero no contiene extensiones.");
      const updated = [...repositories(), repository];
      await persistRepositoryUrls(updated);
      setRepositories(updated);
      setRepoIndex(updated.length - 1);
      setEntryPage(0);
      setImportReport(null);
      setPluginAnalysis(null);
      setStatus("Repositorio añadido: " + repository.name + ".");
      setInputUrl("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo añadir el repositorio Roku.");
    } finally {
      setBusyId("");
    }
  };

  const downloadExtension = async (entry: RokuExtensionEntry) => {
    if (installedIds().includes(entry.id)) {
      setStatus(entry.name + " ya está instalada.");
      return;
    }
    setBusyId(entry.id);
    setStatus("Validando e instalando " + entry.name + "…");
    try {
      const config = await fetchExtensionProviderConfig(entry);
      await persistImportedProviders([config]);
      setInstalledIds(ids => [...new Set([...ids, config.id])]);
      setStatus("Instalada: " + config.name + ". Ya está disponible para el catálogo y la búsqueda.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo instalar " + entry.name + ".");
    } finally {
      setBusyId("");
    }
  };

  const removeRepository = async () => {
    const selected = selectedRepository();
    if (!selected || selected.url === builtInDemoRepository.url) {
      setStatus("El repositorio de demostración no se puede quitar.");
      return;
    }
    const updated = repositories().filter(item => item.url !== selected.url);
    try {
      await persistRepositoryUrls(updated);
      setRepositories(updated);
      setRepoIndex(Math.max(0, repoIndex() - 1));
      setEntryPage(0);
      setStatus("Repositorio eliminado. Los proveedores instalados se conservan.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo guardar el cambio.");
    }
  };

  const openInput = (mode: "roku" | "android" | "analyze") => {
    setInputMode(mode);
    setInputUrl("");
    setShowKeyboard(true);
  };

  return (
    <group>
      <label text="CENTRO DE EXTENSIONES" color="0xFFFFFFFF" width={1300} height={54} font="font:LargeBoldSystemFont" />
      <label translation={[0, 48]} text="Añade proveedores compatibles y amplía tu catálogo." color="0xA0A0A0FF" width={1300} height={34} />
      <group translation={[0, 104]}>
        <FocusActionButton label="＋ REPO ROKU" focusId={props.initialFocusId} width={390} onSelect={() => openInput("roku")} />
        <group translation={[410, 0]}>
          <FocusActionButton label="IMPORTAR ANDROID" width={390} onSelect={() => openInput("android")} />
        </group>
        <group translation={[820, 0]}>
          <FocusActionButton label="ADAM KNIGHT MEGAREPO" width={390} onSelect={() => { void importAdamKnightRepo(); }} />
        </group>
        <group translation={[1215, 0]}><FocusActionButton label="PORTS NATIVOS" width={250} onSelect={() => { setShowNativePorts(true); setImportReport(null); setPluginAnalysis(null); }} /></group>
        <group translation={[1480, 0]}><FocusActionButton label="CATALOGOGENERAL · CS3" width={330} onSelect={() => { setInputUrl(CATALOGO_GENERAL_CS3_URL); void analyzePluginUrl(CATALOGO_GENERAL_CS3_URL); }} /></group>
      </group>
      <rectangle translation={[0, 190]} width={1320} height={2} color="0x303030FF" />
      <label translation={[0, 210]} text={status()} color="0xD4DCEEFF" width={1300} height={54} />
      {importReport() ? (
        <group translation={[0, 270]}>
          <label text={"REPOSITORIO ANDROID · " + importReport()!.repository.name} color="0xFFFFFFFF" width={1280} height={32} />
          <label translation={[0, 34]} text={importReport()!.plugins.length + " plugins detectados · " + importReport()!.convertedAdapters.length + " adaptadores Roku generados."} color="0xA0A0A0FF" width={1280} height={32} />
          <label translation={[0, 68]} text={"CINE / SERIES EN EL REPO: " + importReport()!.plugins.filter(plugin => plugin.status === 1 && (plugin.tvTypes ?? []).some(type => ["Movie", "TvSeries", "Anime", "Documentary"].includes(type)) && !(plugin.tvTypes ?? []).includes("NSFW")).length} color="0xA8D8A8FF" width={1280} height={30} />
          <label translation={[0, 104]} text={"ADAPTADORES NATIVOS LISTOS: " + importReport()!.convertedAdapters.length + " · TOTAL DE PLUGINS: " + importReport()!.plugins.length} color="0xA8D8A8FF" width={1280} height={30} />
          <label translation={[0, 140]} text="CatalogoGeneral.cs3 se analiza aquí para extraer clases, operaciones y endpoints; después se porta a TypeScript/Roku. El DEX Android no se instala directamente." color="0xFFB0B0FF" width={1380} height={42} />
        </group>
      ) : pluginAnalysis() ? (
        <group translation={[0, 270]}>
          <label text={"ARCHIVO · " + pluginAnalysis()!.fileName + " · " + Math.round(pluginAnalysis()!.archiveBytes / 1024) + " KB"} color="0xFFFFFFFF" width={1280} height={32} />
          <label translation={[0, 34]} text={"Complejidad " + pluginAnalysis()!.complexity + " · " + pluginAnalysis()!.classFiles + " clases · " + pluginAnalysis()!.dexFiles.length + " DEX"} color="0xA0A0A0FF" width={1280} height={32} />
          <label translation={[0, 68]} text={pluginAnalysis()!.recommendation} color="0xFFB0B0FF" width={1280} height={52} />
          <label translation={[0, 124]} text={"OPERACIONES · Catálogo " + (pluginAnalysis()!.operationCoverage.catalog ? "✓" : "—") + " · Búsqueda " + (pluginAnalysis()!.operationCoverage.search ? "✓" : "—") + " · Fichas " + (pluginAnalysis()!.operationCoverage.details ? "✓" : "—") + " · Episodios " + (pluginAnalysis()!.operationCoverage.episodes ? "✓" : "—") + " · Fuentes " + (pluginAnalysis()!.operationCoverage.sources ? "✓" : "—")} color="0xD6D6DFFF" width={1380} height={30} />
          <label translation={[0, 158]} text={"CLASES PROVIDER · " + pluginAnalysis()!.providerClasses.slice(0, 3).map(item => item.name.split(".").pop()).join(" · ")} color="0xB9B9C2FF" width={1380} height={30} />
          <label translation={[0, 192]} text={"MÉTODOS · " + pluginAnalysis()!.detectedMethods.slice(0, 6).join(" · ")} color="0xB9B9C2FF" width={1380} height={30} />
          <label translation={[0, 226]} text={"ENDPOINTS · " + pluginAnalysis()!.networkEndpoints.slice(0, 3).join(" · ").slice(0, 180)} color="0xFFB0B0FF" width={1380} height={30} />
        </group>
      ) : null}
      <rectangle translation={[0, 460]} width={1380} height={1} color="0x303030FF" />
      <label translation={[0, 480]} text={importReport() ? "EXTENSIONES ANDROID · CATÁLOGO COMPLETO" : "REPOSITORIOS"} color="0xFFFFFFFF" width={500} height={34} font="font:MediumBoldSystemFont" />
      <label translation={[1000, 480]} text={importReport() ? String(androidCatalogPlugins().length) + " extensiones" : (repositories().length ? String(repoIndex() + 1) + " / " + String(repositories().length) : "0 / 0")} color="0xA0A0A0FF" width={300} height={34} />
      <group translation={[0, 522]}>
        <FocusActionButton label={importReport() ? "‹ ANTERIOR" : "‹ REPO ANTERIOR"} width={250} onSelect={() => {
          if (importReport()) setAndroidPage(Math.max(0, androidPage() - 1));
          else { setRepoIndex(Math.max(0, repoIndex() - 1)); setEntryPage(0); }
        }} />
        <group translation={[270, 0]}>
          <FocusActionButton label={importReport() ? "SIGUIENTE ›" : "SIGUIENTE REPO ›"} width={270} onSelect={() => {
            if (importReport()) setAndroidPage(Math.min(androidPageCount() - 1, androidPage() + 1));
            else { setRepoIndex(Math.min(repositories().length - 1, repoIndex() + 1)); setEntryPage(0); }
          }} />
        </group>
        {importReport() ? (
          <label translation={[620, 18]} text={"Página " + String(androidPage() + 1) + " de " + String(androidPageCount()) + " · " + String(androidCatalogPlugins().length) + " extensiones"} color="0xA0A0A0FF" width={370} height={32} />
        ) : (
          <group translation={[1010, 0]}>
            <FocusActionButton label="QUITAR REPO" width={260} onSelect={() => { void removeRepository(); }} />
          </group>
        )}
      </group>
      {importReport() ? (
        <group translation={[0, 600]}>
          {visibleAndroidPlugins().map((plugin, index) => (
            <group translation={[0, index * 120]}>
              <rectangle width={1380} height={110} color={index % 2 === 0 ? "0x171717FF" : "0x202020FF"} effect={<effect borderRadius={12} />} />
              <label translation={[24, 14]} text={plugin.name + " · v" + String(plugin.version)} color="0xFFFFFFFF" width={930} height={36} />
              <label translation={[24, 58]} text={(plugin.language ?? "idioma no indicado") + " · " + (plugin.tvTypes ?? []).join(", ") + " · " + (plugin.conversion === "roku-adapter-generated" ? "PORT NATIVO LISTO" : "PORT ROKU PENDIENTE")} color={plugin.conversion === "roku-adapter-generated" ? "0xA8D8A8FF" : "0xFFB0B0FF"} width={960} height={30} />
              <group translation={[1030, 22]}>
                <FocusActionButton label={plugin.conversion === "roku-adapter-generated" ? "ADAPTADOR LISTO" : "ANALIZAR .CS3"} width={340} onSelect={() => {
                  if (plugin.conversion !== "roku-adapter-generated") void analyzePluginUrl(plugin.url);
                }} />
              </group>
            </group>
          ))}
        </group>
      ) : selectedRepository() ? (
        <group translation={[0, 530]}>
          <label text={selectedRepository()!.name} color="0xDDE5F5FF" width={1280} height={38} font="font:MediumBoldSystemFont" />
          {visibleEntries().map((entry, index) => (
            <group translation={[0, 48 + index * 112]}>
              <rectangle width={1320} height={98} color={index % 2 === 0 ? "0x171717FF" : "0x202020FF"} effect={<effect borderRadius={14} />} />
              <label translation={[20, 12]} text={entry.name + (entry.version ? "  ·  v" + entry.version : "")} color="0xFFFFFFFF" width={820} height={34} />
              <label translation={[20, 50]} text={entry.description ?? "Proveedor Roku compatible"} color="0xA0A0A0FF" width={820} height={30} />
              <group translation={[930, 16]}>
                <FocusActionButton label={installedIds().includes(entry.id) ? "INSTALADA" : busyId() === entry.id ? "INSTALANDO…" : "INSTALAR"} width={350} onSelect={() => { void downloadExtension(entry); }} />
              </group>
            </group>
          ))}
          <group translation={[0, 390]}>
            <FocusActionButton label="‹ EXTENSIONES" width={250} onSelect={() => setEntryPage(Math.max(0, entryPage() - 1))} />
            <group translation={[270, 0]}>
              <FocusActionButton label="MÁS EXTENSIONES ›" width={300} onSelect={() => setEntryPage(Math.min(pageCount() - 1, entryPage() + 1))} />
            </group>
            <label translation={[620, 18]} text={"Página " + String(entryPage() + 1) + " de " + String(pageCount())} color="0xA0A0A0FF" width={300} height={32} />
          </group>
        </group>
      ) : (
        <label translation={[0, 550]} text="No hay repositorios. Añade un índice Roku compatible." color="0xA0A0A0FF" width={1200} height={42} />
      )}
      {showNativePorts() ? (
        <group translation={[0, 0]}>
          <rectangle width={1400} height={1120} color="0x090B10FF" />
          <label translation={[30, 24]} text="PROVEEDORES NATIVOS PARA ROKU" color="0xFFFFFFFF" width={1000} height={48} font="font:LargeBoldSystemFont" />
          <label translation={[30, 78]} text="Los catálogos de metadatos no entregan vídeo por sí solos." color="0xB8C0D0FF" width={1280} height={36} />
          {catalogProviders.list().map((provider, index) => (
            <group translation={[30, 140 + index * 112]}>
              <rectangle width={1320} height={96} color={index % 2 === 0 ? "0x171D28FF" : "0x202633FF"} />
              <label translation={[20, 12]} text={provider.name} color="0xFFFFFFFF" width={520} height={34} />
              <label translation={[20, 50]} text={provider.id === "open-media" ? "Películas completas Creative Commons MP4" : provider.id === "internet-archive" ? "Cine MP4 con licencia pública verificada" : provider.id === "invidious-youtube" ? "Vídeos Creative Commons MP4" : provider.id === "dailymotion" ? "Catálogo público de vídeos" : "Metadatos; no entrega archivos de vídeo"} color="0xB8C0D0FF" width={950} height={30} />
              <label translation={[1040, 32]} text={provider.id === "tmdb-movies" || provider.id === "tmdb-series" || provider.id === "tvmaze" || provider.id === "kitsu" ? "METADATOS" : "PORT ROKU"} color="0x91D6A0FF" width={250} height={30} />
            </group>
          ))}
          <group translation={[30, 1010]}>
            <FocusActionButton label="VOLVER A EXTENSIONES" width={420} onSelect={() => setShowNativePorts(false)} />
          </group>
        </group>
      ) : null}
      {showKeyboard() && (
        <StandardKeyboardDialog
          title={inputMode() === "android" ? "Importar repositorio CloudStream Android" : inputMode() === "analyze" ? "Analizar plugin .cs3" : "Añadir repositorio Roku"}
          message={[inputMode() === "android" ? "Introduce la URL HTTPS del archivo repo.json." : inputMode() === "analyze" ? "Introduce la URL HTTPS directa del archivo .cs3." : "Introduce la URL HTTPS del índice JSON Roku (name y extensions)."]}
          keyboardDomain="generic"
          text={inputUrl()}
          buttons={["CONTINUAR", "CANCELAR"]}
          onText={(text) => setInputUrl(text)}
          onButtonSelected={(index) => {
            setShowKeyboard(false);
            if (index === 0) void (inputMode() === "android" ? importAndroidRepo() : inputMode() === "analyze" ? analyzePlugin() : addRepository());
          }}
          onWasClosed={() => setShowKeyboard(false)}
        />
      )}
    </group>
  );
}

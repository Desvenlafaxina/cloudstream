import { createSignal, onMount } from "@roku-sdk/solid";
import { StandardKeyboardDialog } from "@roku-sdk/components";
import { getRegistry } from "@roku-sdk/runtime/registry";
import { FocusActionButton } from "../components/FocusActionButton";
import { fetchRepository, fetchExtensionProviderConfig, normalizeRepositoryUrl, type RokuExtensionRepository, type RokuExtensionEntry } from "../services/extension-repository";
import { importAndroidCloudStreamRepository, type RokuConversionReport } from "../services/android-cloudstream-repo";
import { persistImportedProviders } from "../services/catalog-service";
import { getImportedProviderConfigs } from "../services/provider-config-store";
import { analyzeAndroidCloudStreamPlugin, type AndroidPluginAnalysis } from "../services/android-plugin-analyzer";

const registrySection = "cloudstream-repositories";
const registryKey = "urls";

const builtInDemoRepository: RokuExtensionRepository = {
  name: "CloudStream Roku · Extensión de demostración",
  url: "https://raw.githubusercontent.com/Desvenlafaxina/cloudstream/fix/roku-v1/roku/repository-demo/index.json",
  extensions: [{
    id: "bbb-open-movie",
    name: "Big Buck Bunny · Película abierta",
    description: "Proveedor Roku de prueba con catálogo, búsqueda y fuente MP4 pública autorizada.",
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
  const [status, setStatus] = createSignal("Añade un repositorio para explorar sus extensiones.");
  const [busyId, setBusyId] = createSignal("");
  const [inputMode, setInputMode] = createSignal<"roku" | "android" | "analyze">("roku");
  const [importReport, setImportReport] = createSignal<RokuConversionReport | null>(null);
  const [pluginAnalysis, setPluginAnalysis] = createSignal<AndroidPluginAnalysis | null>(null);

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
        if (urls.length && valid.length < urls.length) setStatus("Algunos repos guardados no respondieron o tienen formato incorrecto.");
        else setStatus("La extensión de demostración ya está disponible. Selecciona Descargar extensión para instalarla.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "No se pudieron cargar los repositorios guardados.");
      }
    })();
  });

  const importAndroidRepo = async () => {
    setBusyId("android");
    setStatus("Leyendo repo Android CloudStream y sus plugins…");
    try {
      const report = await importAndroidCloudStreamRepository(inputUrl());
      if (report.convertedAdapters.length) {
        await persistImportedProviders(report.convertedAdapters.map(adapter => adapter.config));
        setInstalledIds(ids => [...new Set([...ids, ...report.convertedAdapters.map(adapter => adapter.config.id)])]);
      }
      setImportReport(report);
      setStatus("Repo Android reconocido: " + report.repository.name + " · " + report.plugins.length + " plugins · " + report.convertedAdapters.length + " adaptadores Roku instalados. Los demás requieren port.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo importar el repo Android.");
    } finally {
      setBusyId("");
    }
  };

  const analyzePlugin = async () => {
    setBusyId("analyze");
    setImportReport(null);
    setPluginAnalysis(null);
    setStatus("Descargando y examinando la estructura del plugin Android…");
    try {
      const report = await analyzeAndroidCloudStreamPlugin(inputUrl());
      setPluginAnalysis(report);
      setStatus("Análisis completado: " + report.fileName + " · complejidad " + report.complexity + ".");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo analizar el plugin.");
    } finally {
      setBusyId("");
    }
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
    setStatus("Consultando repositorio…");
    try {
      let repository: RokuExtensionRepository;
      try {
        repository = await fetchRepository(url);
      } catch {
        const leaf = url.split("/").pop()?.replace(/\.(json|txt)$/i, "") || "provider";
        const entry: RokuExtensionEntry = {
          id: leaf.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 48) || "imported-provider",
          name: leaf,
          providerType: "json-api",
          manifestUrl: url,
        };
        repository = {
          name: "Extensión individual: " + leaf,
          url,
          extensions: [{ ...entry, version: "disponible", description: "Manifiesto JSON Roku. Descárgalo para instalarlo." }],
        };
      }
      if (!repository.extensions.length) throw new Error("El repositorio no contiene extensiones.");
      const updated = [...repositories(), repository];
      const registry = await getRegistry();
      registry.create(registrySection).write(registryKey, JSON.stringify(updated.map(item => item.url)));
      await registry.flush();
      setRepositories(updated);
      setStatus("Repositorio añadido: " + repository.name + ". Ahora puedes descargar cada extensión por separado.");
      setInputUrl("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo añadir el repositorio.");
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
    setStatus("Descargando e instalando " + entry.name + "…");
    try {
      const config = await fetchExtensionProviderConfig(entry);
      await persistImportedProviders([config]);
      setInstalledIds(ids => [...new Set([...ids, config.id])]);
      setStatus("Extensión instalada: " + config.name + ". Ya está registrada en el catálogo y la búsqueda.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo instalar " + entry.name + ".");
    } finally {
      setBusyId("");
    }
  };

  const removeRepository = async (url: string) => {
    const updated = repositories().filter(repository => repository.url !== url);
    try {
      const registry = await getRegistry();
      registry.create(registrySection).write(registryKey, JSON.stringify(updated.map(item => item.url)));
      await registry.flush();
      setRepositories(updated);
      setStatus("Repositorio eliminado. Las extensiones ya instaladas se conservan.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo guardar el cambio.");
    }
  };

  return (
    <group>
      <label text="Extensiones y repositorios" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 72]} text="Añade repositorios y descarga únicamente las extensiones que quieras instalar." color="0xAEB3C2FF" width={1400} height={50} />
      <group translation={[0, 145]}>
        <FocusActionButton label="＋ Añadir repositorio Roku compatible" width={560} onSelect={() => { setInputMode("roku"); setInputUrl(""); setShowKeyboard(true); }} />
        <group translation={[590, 0]}>
          <FocusActionButton label="Importar repo Android CloudStream" width={600} onSelect={() => { setInputMode("android"); setInputUrl(""); setShowKeyboard(true); }} />
        </group>
        <group translation={[0, 72]}>
          <FocusActionButton label="Analizar archivo .cs3 Android" width={560} onSelect={() => { setInputMode("analyze"); setInputUrl(""); setShowKeyboard(true); }} />
        </group>
      </group>
      <label translation={[0, 235]} text={status()} color="0xB8C4DFFF" width={1400} height={60} />
      {importReport() && (
        <group translation={[0, 305]}>
          <label text={"Repo Android: " + importReport()!.repository.name} color="0xFFFFFFFF" width={1100} height={40} />
          <label translation={[0, 42]} text={importReport()!.plugins.length + " plugins detectados · " + importReport()!.convertedAdapters.length + " adaptadores Roku instalados. Los .cs3/DEX no se ejecutan en Roku."} color="0xB8C4DFFF" width={1400} height={48} />
          {importReport()!.plugins.slice(0, 5).map((plugin, index) => (
            <label translation={[0, 92 + index * 36]} text={plugin.name + " · " + (plugin.conversion === "roku-adapter-generated" ? "adaptador Roku generado" : plugin.conversion === "portable-adapter-invalid" ? "contrato portable inválido" : "requiere port Roku")} color="0xAEB3C2FF" width={1400} height={34} />
          ))}
        </group>
      )}
      {pluginAnalysis() && (
        <group translation={[0, 305]}>
          <label text={"Análisis: " + pluginAnalysis()!.fileName + " · " + Math.round(pluginAnalysis()!.archiveBytes / 1024) + " KB · " + pluginAnalysis()!.dexFiles.length + " DEX"} color="0xFFFFFFFF" width={1300} height={40} />
          <label translation={[0, 42]} text={"Complejidad: " + pluginAnalysis()!.complexity + " · clases: " + pluginAnalysis()!.classFiles + " · " + pluginAnalysis()!.portabilityAssessment} color="0xB8C4DFFF" width={1400} height={42} />
          <label translation={[0, 90]} text={"Capacidades: " + pluginAnalysis()!.capabilities.join(", ") + " · APIs: " + pluginAnalysis()!.androidApis.slice(0, 5).join(", ")} color="0xAEB3C2FF" width={1400} height={60} />
          <label translation={[0, 155]} text={"Endpoints: " + pluginAnalysis()!.networkEndpoints.slice(0, 6).join(" · ")} color="0xAEB3C2FF" width={1400} height={60} />
          <label translation={[0, 220]} text={pluginAnalysis()!.recommendation} color="0xB8C4DFFF" width={1400} height={70} />
        </group>
      )}
      <label translation={[0, importReport() ? 570 : pluginAnalysis() ? 600 : 315]} text="Extensiones disponibles" color="0xFFFFFFFF" width={1300} height={42} font="font:MediumBoldSystemFont" />
      {repositories().map((repository, repoIndex) => (
        <group translation={[0, (importReport() ? 625 : pluginAnalysis() ? 655 : 370) + repoIndex * (repository.extensions.length * 105 + 95)]}>
          <label text={repository.name} color="0xFFFFFFFF" width={1000} height={38} />
          <group translation={[1080, 0]}>
            <FocusActionButton label="Quitar repo" width={190} onSelect={() => { void removeRepository(repository.url); }} />
          </group>
          {repository.extensions.map((entry, index) => (
            <group translation={[0, 48 + index * 105]}>
              <label text={entry.name + (entry.version ? " · v" + entry.version : "")} color="0xDDE3F2FF" width={820} height={34} />
              <label translation={[0, 35]} text={entry.description ?? "Proveedor Roku compatible"} color="0x8792A8FF" width={900} height={30} />
              <group translation={[970, 8]}>
                <FocusActionButton label={installedIds().includes(entry.id) ? "Instalada" : busyId() === entry.id ? "Descargando…" : "Descargar extensión"} width={330} focusId={repoIndex === 0 && index === 0 ? props.initialFocusId : undefined} onSelect={() => { void downloadExtension(entry); }} />
              </group>
            </group>
          ))}
        </group>
      ))}
      {repositories().length === 0 && <label translation={[0, 370]} text="Todavía no hay repositorios. Añade uno para ver las extensiones disponibles." color="0x8792A8FF" width={1300} height={42} />}
      {showKeyboard() && (
        <StandardKeyboardDialog
          title={inputMode() === "android" ? "Importar repo Android CloudStream" : inputMode() === "analyze" ? "Analizar plugin Android .cs3" : "Añadir repositorio Roku"}
          message={[inputMode() === "android" ? "Pega la URL HTTPS del repo.json de CloudStream Android." : inputMode() === "analyze" ? "Pega la URL HTTPS directa del archivo .cs3." : "Pega la URL HTTPS del índice Roku o del manifiesto JSON de una extensión."]}
          keyboardDomain="generic"
          text={inputUrl()}
          buttons={["Continuar", "Cancelar"]}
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

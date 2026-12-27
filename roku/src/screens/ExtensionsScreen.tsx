import { createSignal, onMount } from "@roku-sdk/solid";
import { StandardKeyboardDialog } from "@roku-sdk/components";
import { getRegistry } from "@roku-sdk/runtime/registry";
import { FocusActionButton } from "../components/FocusActionButton";
import { fetchRepository, fetchExtensionProviderConfig, normalizeRepositoryUrl, type RokuExtensionRepository } from "../services/extension-repository";
import { importAndroidCloudStreamRepository, type RokuConversionReport } from "../services/android-cloudstream-repo";
import { persistImportedProviders } from "../services/catalog-service";
import { analyzeAndroidCloudStreamPlugin, type AndroidPluginAnalysis } from "../services/android-plugin-analyzer";

const registrySection = "cloudstream-repositories";
const registryKey = "urls";

export function ExtensionsScreen(props: { initialFocusId: object }) {
  const [repositories, setRepositories] = createSignal<RokuExtensionRepository[]>([]);
  const [showKeyboard, setShowKeyboard] = createSignal(false);
  const [inputUrl, setInputUrl] = createSignal("");
  const [status, setStatus] = createSignal("Añade un repositorio compatible con CloudStream Roku.");
  const [busy, setBusy] = createSignal(false);
  const [importReport, setImportReport] = createSignal<RokuConversionReport | null>(null);
  const [inputMode, setInputMode] = createSignal<"roku" | "android" | "analyze">("roku");
  const [pluginAnalysis, setPluginAnalysis] = createSignal<AndroidPluginAnalysis | null>(null);

  onMount(() => {
    void (async () => {
      try {
        const registry = await getRegistry();
        const saved = registry.create(registrySection).read(registryKey);
        const urls: string[] = saved ? JSON.parse(saved) as string[] : [];
        const loaded = await Promise.allSettled(urls.map(url => fetchRepository(url)));
        const valid = loaded.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
        setRepositories(valid);
        if (urls.length && valid.length < urls.length) setStatus("Algunos repos guardados no respondieron o tienen formato incorrecto.");
        else if (valid.length) setStatus("Repositorios cargados. Se conservan al cerrar la app.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "No se pudieron cargar los repositorios guardados.");
      }
    })();
  });

  const importAndroidRepo = async () => {
    setBusy(true);
    setStatus("Leyendo repo Android CloudStream y sus plugins…");
    try {
      const report = await importAndroidCloudStreamRepository(inputUrl());
      if (report.convertedAdapters.length) await persistImportedProviders(report.convertedAdapters.map(adapter => adapter.config));
      setImportReport(report);
      setStatus("Repo Android reconocido: " + report.repository.name + " · " + report.plugins.length + " plugins · " + report.convertedAdapters.length + " proveedores Roku guardados y registrados. Los demás requieren port.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo importar el repo Android.");
    } finally {
      setBusy(false);
    }
  };

  const analyzePlugin = async () => {
    setBusy(true);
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
      setBusy(false);
    }
  };

  const addRepository = async () => {
    let url: string;
    try {
      url = normalizeRepositoryUrl(inputUrl());
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "URL inválida.");
      return;
    }
    if (repositories().some(repository => repository.url === url)) {
      setStatus("Ese repositorio ya está añadido.");
      return;
    }
    setBusy(true);
    setStatus("Consultando repositorio…");
    try {
      let repository: RokuExtensionRepository;
      let configs: Awaited<ReturnType<typeof fetchExtensionProviderConfig>>[] = [];
      try {
        repository = await fetchRepository(url);
        const manifests = await Promise.allSettled(repository.extensions.map(entry => fetchExtensionProviderConfig(entry)));
        configs = manifests.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      } catch {
        // A single provider manifest can be imported without a repository index.
        const leaf = url.split("/").pop()?.replace(/\.(json|txt)$/i, "") || "provider";
        const entry = {
          id: leaf.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 48) || "imported-provider",
          name: leaf,
          providerType: "json-api" as const,
          manifestUrl: url,
        };
        const config = await fetchExtensionProviderConfig(entry);
        configs = [config];
        repository = {
          name: config.name,
          url,
          extensions: [{ ...entry, version: "imported", description: "Proveedor importado desde un manifiesto JSON directo." }],
        };
      }
      if (!configs.length) throw new Error("Se encontró el repositorio, pero ninguna extensión contiene un manifiesto Roku compatible. Los .cs3 necesitan un adaptador Roku.");
      await persistImportedProviders(configs);
      const updated = [...repositories(), repository];
      const registry = await getRegistry();
      registry.create(registrySection).write(registryKey, JSON.stringify(updated.map(item => item.url)));
      await registry.flush();
      setRepositories(updated);
      setStatus("Añadido: " + repository.name + " · " + repository.extensions.length + " extensiones · " + configs.length + " proveedores Roku instalados.");
      setInputUrl("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo añadir el repositorio.");
    } finally {
      setBusy(false);
    }
  };

  const removeRepository = async (url: string) => {
    const updated = repositories().filter(repository => repository.url !== url);
    try {
      const registry = await getRegistry();
      registry.create(registrySection).write(registryKey, JSON.stringify(updated.map(item => item.url)));
      await registry.flush();
      setRepositories(updated);
      setStatus("Repositorio eliminado.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo guardar el cambio.");
    }
  };

  return (
    <group>
      <label text="Extensiones y repositorios" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
      <label translation={[0, 72]} text="Añade un índice Roku, un manifiesto JSON de proveedor o importa un repo Android CloudStream." color="0xAEB3C2FF" width={1300} height={50} />
      <group translation={[0, 145]}>
        <FocusActionButton label="＋ Añadir repositorio Roku compatible" width={560} focusId={props.initialFocusId} onSelect={() => { setInputMode("roku"); setInputUrl(""); setShowKeyboard(true); }} />
        <group translation={[590, 0]}>
          <FocusActionButton label="Importar repo Android CloudStream" width={600} onSelect={() => { setInputMode("android"); setInputUrl(""); setShowKeyboard(true); }} />
        </group>
        <group translation={[0, 72]}>
          <FocusActionButton label="Analizar archivo .cs3 Android" width={560} onSelect={() => { setInputMode("analyze"); setInputUrl(""); setShowKeyboard(true); }} />
        </group>
      </group>
      <label translation={[0, 235]} text={status()} color="0xB8C4DFFF" width={1300} height={60} />
      {importReport() && (
        <group translation={[0, 315]}>
          <label text={"Repo Android: " + importReport()!.repository.name} color="0xFFFFFFFF" width={1100} height={40} />
          <label translation={[0, 42]} text={importReport()!.plugins.length + " plugins detectados · " + importReport()!.convertedAdapters.length + " proveedores Roku registrados. Los .cs3/DEX no se ejecutan en Roku."} color="0xB8C4DFFF" width={1400} height={48} />
          {importReport()!.plugins.slice(0, 6).map((plugin, index) => (
            <label translation={[0, 92 + index * 38]} text={plugin.name + " · " + (plugin.conversion === "roku-adapter-generated" ? "configuración Roku generada" : plugin.conversion === "portable-adapter-invalid" ? "contrato portable inválido" : "requiere port Roku") + " · " + (plugin.language ?? "idioma no declarado")} color="0xAEB3C2FF" width={1400} height={36} />
          ))}
        </group>
      )}
      {pluginAnalysis() && (
        <group translation={[0, 315]}>
          <label text={"Análisis: " + pluginAnalysis()!.fileName + " · " + Math.round(pluginAnalysis()!.archiveBytes / 1024) + " KB · " + pluginAnalysis()!.dexFiles.length + " DEX"} color="0xFFFFFFFF" width={1300} height={40} />
          <label translation={[0, 42]} text={"Complejidad estimada: " + pluginAnalysis()!.complexity + " · clases: " + pluginAnalysis()!.classFiles} color="0xB8C4DFFF" width={1300} height={36} />
          <label translation={[0, 80]} text={"Capacidades: " + (pluginAnalysis()!.capabilities.join(", ") || "sin patrones reconocidos")} color="0xAEB3C2FF" width={1400} height={48} />
          <label translation={[0, 132]} text={"API Android: " + (pluginAnalysis()!.androidApis.join(", ") || "sin referencias reconocidas")} color="0xAEB3C2FF" width={1400} height={48} />
          <label translation={[0, 184]} text={"Métodos detectados: " + (pluginAnalysis()!.detectedMethods.slice(0, 8).join(", ") || "sin métodos reconocibles")} color="0xAEB3C2FF" width={1400} height={76} />
          <label translation={[0, 262]} text={"Clases candidatas: " + pluginAnalysis()!.providerClasses.length + (pluginAnalysis()!.providerClasses.length ? " · " + pluginAnalysis()!.providerClasses.slice(0, 3).map(item => item.name + " extends " + (item.superclass || "—") + (item.interfaces.length ? " implements " + item.interfaces.slice(0, 2).join(", ") : "")).join(" | ") : "")} color="0xAEB3C2FF" width={1400} height={68} />
          <label translation={[0, 332]} text={"Operaciones por clase: " + (pluginAnalysis()!.providerClasses.slice(0, 3).map(item => item.name.split(".").pop() + ": " + item.methods.join(", ")).join(" | ") || "sin clases candidatas")} color="0xAEB3C2FF" width={1400} height={76} />
          <label translation={[0, 492]} text={"Llamadas dentro del código: " + (pluginAnalysis()!.detectedCalls.slice(0, 6).map(value => value.split(".").slice(-2).join(".")).join(", ") || "sin llamadas reconocidas")} color="0xAEB3C2FF" width={1400} height={68} />
          <label translation={[0, 562]} text={"Endpoints detectados: " + (pluginAnalysis()!.networkEndpoints.slice(0, 6).join(" · ") || "sin rutas de red reconocibles")} color="0xAEB3C2FF" width={1400} height={68} />
          <label translation={[0, 632]} text={"Operaciones detectadas: " + Object.entries(pluginAnalysis()!.operationCoverage).filter(([, found]) => found).map(([name]) => name).join(", ") + " · evaluación: " + pluginAnalysis()!.portabilityAssessment} color="0xB8C4DFFF" width={1400} height={68} />
          <label translation={[0, 702]} text={"Firmas DEX: " + (pluginAnalysis()!.providerMethodSignatures.slice(0, 4).join(" | ") || "no extraídas")} color="0xAEB3C2FF" width={1400} height={82} />
          <label translation={[0, 786]} text={"Dependencias por portar: " + (pluginAnalysis()!.portabilityFindings.slice(0, 3).join(" | ") || "sin dependencias adicionales reconocidas")} color="0xAEB3C2FF" width={1400} height={82} />
          <label translation={[0, 790]} text={"Cuerpos DEX examinados: " + pluginAnalysis()!.analyzedMethodBodies + " · " + pluginAnalysis()!.recommendation} color="0xB8C4DFFF" width={1400} height={68} />
        </group>
      )}
      <label translation={[0, importReport() ? 690 : pluginAnalysis() ? 1230 : 315]} text="Repositorios Roku guardados" color="0xFFFFFFFF" width={1300} height={42} font="font:MediumBoldSystemFont" />
      {repositories().map((repository, index) => (
        <group translation={[0, (importReport() ? 745 : pluginAnalysis() ? 1285 : 370) + index * 95]}>
          <label text={repository.name + " · " + repository.extensions.length + " extensiones"} color="0xFFFFFFFF" width={800} height={38} />
          <label translation={[0, 40]} text={repository.url} color="0x8792A8FF" width={1000} height={30} />
          <group translation={[1040, 0]}>
            <FocusActionButton label="Quitar" width={190} onSelect={() => { void removeRepository(repository.url); }} />
          </group>
        </group>
      ))}
      {showKeyboard() && (
        <StandardKeyboardDialog
          title={inputMode() === "android" ? "Importar repo Android CloudStream" : inputMode() === "analyze" ? "Analizar plugin Android .cs3" : "Añadir repositorio Roku"}
          message={[inputMode() === "android" ? "Pega la URL HTTPS del repo.json de CloudStream Android." : inputMode() === "analyze" ? "Pega la URL HTTPS directa del archivo .cs3." : "Pega la URL HTTPS de un índice Roku o el manifiesto JSON de una extensión."]}
          keyboardDomain="generic"
          text={inputUrl()}
          buttons={["Añadir", "Cancelar"]}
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

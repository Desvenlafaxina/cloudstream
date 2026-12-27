import { createSignal, onMount } from "@roku-sdk/solid";
import { StandardKeyboardDialog } from "@roku-sdk/components";
import { getRegistry } from "@roku-sdk/runtime/registry";
import { FocusActionButton } from "../components/FocusActionButton";
import { fetchRepository, normalizeRepositoryUrl, type RokuExtensionRepository } from "../services/extension-repository";

const registrySection = "cloudstream-repositories";
const registryKey = "urls";

export function ExtensionsScreen(props: { initialFocusId: object }) {
  const [repositories, setRepositories] = createSignal<RokuExtensionRepository[]>([]);
  const [showKeyboard, setShowKeyboard] = createSignal(false);
  const [inputUrl, setInputUrl] = createSignal("");
  const [status, setStatus] = createSignal("Añade un repositorio compatible con CloudStream Roku.");
  const [busy, setBusy] = createSignal(false);

  onMount(() => {
    void (async () => {
      try {
        const registry = await getRegistry();
        const section = registry.create(registrySection);
        const saved = section.read(registryKey);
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

  const addRepository = async () => {
    let url: string;
    try { url = normalizeRepositoryUrl(inputUrl()); }
    catch (error) { setStatus(error instanceof Error ? error.message : "URL inválida."); return; }
    if (repositories().some(repository => repository.url === url)) {
      setStatus("Ese repositorio ya está añadido.");
      return;
    }
    setBusy(true);
    setStatus("Consultando repositorio…");
    try {
      const repository = await fetchRepository(url);
      const updated = [...repositories(), repository];
      const registry = await getRegistry();
      registry.create(registrySection).write(registryKey, JSON.stringify(updated.map(item => item.url)));
      await registry.flush();
      setRepositories(updated);
      setStatus(`Añadido: ${repository.name} · ${repository.extensions.length} extensiones Roku detectadas.`);
      setInputUrl("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudo añadir el repositorio.");
    } finally { setBusy(false); }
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
      <label translation={[0, 72]} text="Añade manualmente la URL HTTPS de un índice JSON compatible con Roku." color="0xAEB3C2FF" width={1300} height={50} />
      <group translation={[0, 145]}>
        <FocusActionButton label="＋ Añadir repositorio por URL" width={520} focusId={props.initialFocusId} onSelect={() => { setInputUrl(""); setShowKeyboard(true); }} />
      </group>
      <label translation={[0, 235]} text={status()} color="0xB8C4DFFF" width={1300} height={60} />
      <label translation={[0, 315]} text="Repositorios guardados" color="0xFFFFFFFF" width={1300} height={42} font="font:MediumBoldSystemFont" />
      {repositories().map((repository, index) => (
        <group translation={[0, 370 + index * 95]}>
          <label text={`${repository.name} · ${repository.extensions.length} extensiones`} color="0xFFFFFFFF" width={800} height={38} />
          <label translation={[0, 40]} text={repository.url} color="0x8792A8FF" width={1000} height={30} />
          <group translation={[1040, 0]}>
            <FocusActionButton label="Quitar" width={190} onSelect={() => { void removeRepository(repository.url); }} />
          </group>
        </group>
      ))}
      {showKeyboard() && (
        <StandardKeyboardDialog
          title="Añadir repositorio"
          message={["Pega o escribe la URL HTTPS del índice Roku JSON."]}
          keyboardDomain="generic"
          text={inputUrl()}
          buttons={["Añadir", "Cancelar"]}
          onText={(text) => setInputUrl(text)}
          onButtonSelected={(index) => {
            setShowKeyboard(false);
            if (index === 0) void addRepository();
          }}
          onWasClosed={() => setShowKeyboard(false)}
        />
      )}
    </group>
  );
}

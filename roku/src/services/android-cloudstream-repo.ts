/**
 * Reader for standard CloudStream Android extension repositories.
 * It imports repository/plugin metadata and produces a Roku conversion report.
 * Android .cs3 artifacts contain JVM/DEX code and cannot be executed on Roku;
 * this reader intentionally does not download or run them.
 */
import { normalizeRepositoryUrl } from "./extension-repository";

export interface AndroidCloudStreamPlugin {
  name: string;
  internalName: string;
  url: string;
  version: number;
  apiVersion: number;
  status: number;
  authors: string[];
  description?: string;
  repositoryUrl?: string;
  tvTypes?: string[];
  language?: string;
  iconUrl?: string;
  fileSize?: number;
  fileHash?: string;
}
export interface AndroidCloudStreamRepository {
  name: string;
  description?: string;
  iconUrl?: string;
  manifestVersion: number;
  url: string;
  plugins: AndroidCloudStreamPlugin[];
}
export interface RokuConversionReport {
  repository: AndroidCloudStreamRepository;
  plugins: Array<AndroidCloudStreamPlugin & {
    conversion: "metadata-imported-needs-provider-port";
    reason: string;
  }>;
}
function resolveRepoAsset(reference: string, base: string): string {
  if (/^https:\/\//i.test(reference)) return reference;
  const origin = base.match(/^(https:\/\/[^/]+)/i)?.[1];
  if (!origin) throw new Error("URL base del repo inválida.");
  if (reference.startsWith("/")) return origin + reference;
  return base.slice(0, base.lastIndexOf("/") + 1) + reference;
}
export async function importAndroidCloudStreamRepository(url: string): Promise<RokuConversionReport> {
  const normalized = normalizeRepositoryUrl(url);
  const response = await fetch(normalized, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Repo CloudStream HTTP ${response.status}`);
  const raw = await response.json() as Record<string, unknown>;
  if (typeof raw.name !== "string" || !Array.isArray(raw.pluginLists))
    throw new Error("No parece un repo Android de CloudStream: faltan name/pluginLists.");
  const pluginLists = raw.pluginLists.filter((item): item is string => typeof item === "string");
  if (!pluginLists.length) throw new Error("El repositorio no contiene listas de plugins.");
  const pluginResults = await Promise.allSettled(pluginLists.map(async listUrl => {
    const resolved = resolveRepoAsset(listUrl, normalized);
    if (!resolved.startsWith("https://")) throw new Error("La lista de plugins debe usar HTTPS.");
    const listResponse = await fetch(resolved, { headers: { Accept: "application/json" } });
    if (!listResponse.ok) throw new Error(`Lista de plugins HTTP ${listResponse.status}`);
    const data = await listResponse.json();
    if (!Array.isArray(data)) throw new Error("plugins.json debe ser un arreglo.");
    return data;
  }));
  const rawPlugins = pluginResults.flatMap(result => result.status === "fulfilled" ? result.value : []);
  const plugins = rawPlugins.flatMap((item): AndroidCloudStreamPlugin[] => {
    if (!item || typeof item !== "object") return [];
    const p = item as Record<string, unknown>;
    if (typeof p.name !== "string" || typeof p.internalName !== "string" || typeof p.url !== "string") return [];
    return [{
      name: p.name, internalName: p.internalName, url: resolveRepoAsset(p.url, normalized),
      version: typeof p.version === "number" ? p.version : 0,
      apiVersion: typeof p.apiVersion === "number" ? p.apiVersion : 1,
      status: typeof p.status === "number" ? p.status : 1,
      authors: Array.isArray(p.authors) ? p.authors.filter((x): x is string => typeof x === "string") : [],
      description: typeof p.description === "string" ? p.description : undefined,
      repositoryUrl: typeof p.repositoryUrl === "string" ? p.repositoryUrl : undefined,
      tvTypes: Array.isArray(p.tvTypes) ? p.tvTypes.filter((x): x is string => typeof x === "string") : undefined,
      language: typeof p.language === "string" ? p.language : undefined,
      iconUrl: typeof p.iconUrl === "string" ? p.iconUrl : undefined,
      fileSize: typeof p.fileSize === "number" ? p.fileSize : undefined,
      fileHash: typeof p.fileHash === "string" ? p.fileHash : undefined,
    }];
  });
  if (!plugins.length) throw new Error("Se leyó repo.json, pero no se encontraron metadatos de plugins válidos.");
  return {
    repository: {
      name: raw.name,
      description: typeof raw.description === "string" ? raw.description : undefined,
      iconUrl: typeof raw.iconUrl === "string" ? raw.iconUrl : undefined,
      manifestVersion: typeof raw.manifestVersion === "number" ? raw.manifestVersion : 1,
      url: normalized,
      plugins,
    },
    plugins: plugins.map(plugin => ({
      ...plugin,
      conversion: "metadata-imported-needs-provider-port",
      reason: "Plugin Android .cs3/Kotlin: su lógica debe portarse a un adaptador Roku JSON/API; no puede ejecutarse directamente.",
    })),
  };
}

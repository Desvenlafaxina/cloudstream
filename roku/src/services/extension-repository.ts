/**
 * Roku extension repository metadata.
 *
 * Android CloudStream .cs3/DEX packages are not executable on Roku. A repo
 * entry must point to a Roku-compatible provider definition (JSON adapter).
 * This module deliberately never evaluates remote JavaScript or downloads code.
 */
export interface RokuExtensionEntry {
  id: string;
  name: string;
  description?: string;
  version?: string;
  providerType: "json-api";
  manifestUrl: string;
}
export interface RokuExtensionRepository {
  name: string;
  url: string;
  extensions: RokuExtensionEntry[];
}
export function normalizeRepositoryUrl(input: string): string {
  const value = input.trim();
  if (!/^https:\/\//i.test(value)) throw new Error("El repositorio debe usar HTTPS.");
  if (/[\s<>]/.test(value)) throw new Error("La URL contiene caracteres no válidos.");
  return value.replace(/\/$/, "");
}
function resolveHttpsUrl(reference: string, base: string): string {
  const value = reference.trim();
  if (/^https:\/\//i.test(value)) return value;
  const originMatch = base.match(/^(https:\/\/[^/]+)/i);
  if (!originMatch) throw new Error("URL base inválida.");
  if (value.startsWith("/")) return originMatch[1] + value;
  const baseDirectory = base.slice(0, base.lastIndexOf("/") + 1);
  return baseDirectory + value;
}
export function validateRepository(data: unknown, url: string): RokuExtensionRepository {
  const repoUrl = normalizeRepositoryUrl(url);
  if (!data || typeof data !== "object") throw new Error("El repositorio no devolvió JSON válido.");
  const value = data as Record<string, unknown>;
  if (typeof value.name !== "string" || !Array.isArray(value.extensions))
    throw new Error("Formato inválido: se espera name y extensions[].");
  const extensions = value.extensions.map((raw, index) => {
    if (!raw || typeof raw !== "object") throw new Error(`Extensión #${index + 1} inválida.`);
    const entry = raw as Record<string, unknown>;
    if (typeof entry.id !== "string" || typeof entry.name !== "string" ||
        entry.providerType !== "json-api" || typeof entry.manifestUrl !== "string")
      throw new Error(`Extensión #${index + 1}: falta id/name o no es provider Roku json-api.`);
    const manifestUrl = resolveHttpsUrl(entry.manifestUrl, repoUrl);
    if (!manifestUrl.startsWith("https://")) throw new Error("Los manifests de extensiones deben usar HTTPS.");
    return { id: entry.id, name: entry.name, description: typeof entry.description === "string" ? entry.description : undefined,
      version: typeof entry.version === "string" ? entry.version : undefined, providerType: "json-api" as const, manifestUrl };
  });
  return { name: value.name, url: repoUrl, extensions };
}
export async function fetchRepository(url: string): Promise<RokuExtensionRepository> {
  const normalized = normalizeRepositoryUrl(url);
  const response = await fetch(normalized, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Repositorio HTTP ${response.status}`);
  return validateRepository(await response.json(), normalized);
}

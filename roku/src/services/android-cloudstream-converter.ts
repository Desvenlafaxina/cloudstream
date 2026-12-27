/**
 * Safe declarative bridge for CloudStream repository metadata.
 *
 * A .cs3 file contains Android DEX/Kotlin bytecode and cannot be translated
 * into Roku SceneGraph code. This bridge only converts an explicit, portable
 * JSON API contract published alongside a plugin. It never executes or
 * decompiles downloaded code.
 */
export interface RokuAdapterDefinition {
  id: string;
  name: string;
  baseUrl: string;
  endpoints: { home: string; search: string; episodes: string; sources: string };
  headers?: Record<string, string>;
  timeoutMs?: number;
}
export interface ConvertedRokuAdapter {
  id: string;
  name: string;
  providerType: "json-api";
  config: RokuAdapterDefinition;
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
function relativeEndpoint(value: unknown, label: string): string {
  if (!nonEmpty(value) || /^https?:\/\//i.test(value) || value.startsWith("//"))
    throw new Error(`Endpoint ${label} debe ser una ruta relativa.`);
  return value.trim().replace(/^\/+/, "");
}
export function convertPortableProviderMetadata(
  plugin: { internalName: string; name: string; portableAdapter?: unknown },
): ConvertedRokuAdapter | null {
  if (!isRecord(plugin.portableAdapter)) return null;
  const raw = plugin.portableAdapter;
  if (!nonEmpty(raw.baseUrl) || !/^https:\/\/[^/]+/i.test(raw.baseUrl))
    throw new Error(` ${plugin.name}: portableAdapter.baseUrl debe usar HTTPS.`.trim());
  const endpoints = isRecord(raw.endpoints) ? raw.endpoints : {};
  const id = nonEmpty(raw.id) ? raw.id.trim() : plugin.internalName.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const name = nonEmpty(raw.name) ? raw.name.trim() : plugin.name;
  const headers: Record<string, string> = {};
  if (isRecord(raw.headers)) {
    for (const [key, value] of Object.entries(raw.headers)) {
      if (nonEmpty(key) && typeof value === "string") headers[key] = value;
    }
  }
  const config: RokuAdapterDefinition = {
    id, name, baseUrl: raw.baseUrl.replace(/\/+$/, ""),
    endpoints: {
      home: relativeEndpoint(endpoints.home, "home"),
      search: relativeEndpoint(endpoints.search, "search"),
      episodes: relativeEndpoint(endpoints.episodes, "episodes"),
      sources: relativeEndpoint(endpoints.sources, "sources"),
    },
    headers: Object.keys(headers).length ? headers : undefined,
    timeoutMs: typeof raw.timeoutMs === "number" && raw.timeoutMs >= 1000 && raw.timeoutMs <= 30000
      ? Math.round(raw.timeoutMs) : 12000,
  };
  return { id, name, providerType: "json-api", config };
}

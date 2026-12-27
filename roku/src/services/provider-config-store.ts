import { getRegistry } from "@roku-sdk/runtime/registry";
import type { JsonProviderConfig } from "./http-json-provider";

const sectionName = "cloudstream-roku-providers";
const configKey = "imported-json-api";
const MAX_CONFIGS = 20;

/** Small persistent store for generated Roku provider configurations. */
export async function getImportedProviderConfigs(): Promise<JsonProviderConfig[]> {
  const registry = await getRegistry();
  const raw = registry.create(sectionName).read(configKey);
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is JsonProviderConfig => {
      if (!item || typeof item !== "object") return false;
      const value = item as Partial<JsonProviderConfig>;
      return typeof value.id === "string" && typeof value.name === "string" &&
        typeof value.baseUrl === "string" && !!value.endpoints &&
        typeof value.endpoints.home === "string" && typeof value.endpoints.search === "string" &&
        typeof value.endpoints.episodes === "string" && typeof value.endpoints.sources === "string";
    }).slice(0, MAX_CONFIGS);
  } catch {
    return [];
  }
}

export async function saveImportedProviderConfigs(configs: JsonProviderConfig[]): Promise<void> {
  const registry = await getRegistry();
  const unique = new Map<string, JsonProviderConfig>();
  for (const config of configs) unique.set(config.id, config);
  registry.create(sectionName).write(configKey, JSON.stringify([...unique.values()].slice(0, MAX_CONFIGS)));
  await registry.flush();
}

/**
 * Static inspector for CloudStream Android .cs3 plugin archives.
 * Extracts DEX/JAR metadata and known Android API references; it does not
 * execute plugin code or claim to translate arbitrary bytecode.
 */
import { unzipSync } from "fflate";

export interface AndroidPluginAnalysis {
  fileName: string;
  archiveBytes: number;
  dexFiles: string[];
  classFiles: number;
  packages: string[];
  capabilities: string[];
  androidApis: string[];
  detectedMethods: string[];
  providerMethodSignatures: string[];
  providerClasses: DexProviderClass[];
  detectedCalls: string[];
  stringLiterals: string[];
  networkEndpoints: string[];
  analyzedMethodBodies: number;
  operationCoverage: { catalog: boolean; search: boolean; details: boolean; episodes: boolean; sources: boolean };
  portabilityFindings: string[];
  portabilityAssessment: "adapter-candidate" | "manual-port-required" | "insufficient-signals";
  complexity: "low" | "medium" | "high";
  recommendation: string;
}
const MAX_ARCHIVE_BYTES = 12 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 48 * 1024 * 1024;
const patterns: Array<[string, RegExp]> = [
  ["Búsqueda y catálogo", /search\w*|\bsearch\b|getMainPage|mainPage/i],
  ["Carga de fichas", /load\w*|load\(|loadLinks|loadEpisodes/i],
  ["Extracción de fuentes", /loadLinks|ExtractorLink|ExtractorApi|getUrl|extractor/i],
  ["Parseo HTML", /org\.jsoup|Jsoup|Document\.select|\.select\(/i],
  ["Cliente HTTP", /okhttp3|retrofit2|ktor\.client|java\.net\.HttpURLConnection/i],
  ["Cookies y sesiones", /CookieManager|CookieJar|setCookie|CookieStore/i],
  ["WebView / navegador", /android\.webkit\.WebView|WebViewClient|evaluateJavascript/i],
  ["Corrutinas", /kotlinx\.coroutines|Continuation|CoroutineScope/i],
  ["JSON", /kotlinx\.serialization|org\.json|Gson|Moshi/i],
];
const apiPatterns: Array<[string, RegExp]> = [
  ["android.webkit", /android\/webkit|android\.webkit/],
  ["android.content", /android\/content|android\.content/],
  ["android.app", /android\/app|android\.app/],
  ["android.os", /android\/os|android\.os/],
  ["android.util", /android\/util|android\.util/],
  ["androidx", /androidx\//],
  ["okhttp", /okhttp3?\//],
  ["jsoup", /org\/jsoup\//],
  ["kotlinx.coroutines", /kotlinx\/coroutines/],
];
/**
 * Read the DEX string_ids table instead of relying only on raw byte scans.
 * DEX strings are length-prefixed modified UTF-8 entries referenced by offsets.
 */
function readUleb128(bytes: Uint8Array, offset: number): { value: number; next: number } {
  let value = 0;
  let shift = 0;
  let cursor = offset;
  for (let i = 0; i < 5 && cursor < bytes.length; i++) {
    const byte = bytes[cursor++];
    value |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value: value >>> 0, next: cursor };
    shift += 7;
  }
  throw new Error("ULEB128 inválido en DEX.");
}
function decodeUtf8(bytes: Uint8Array): string {
  let result = "";
  for (let i = 0; i < bytes.length;) {
    const a = bytes[i++];
    let code = a;
    if (a < 0x80) code = a;
    else if ((a & 0xe0) === 0xc0 && i < bytes.length) {
      const b = bytes[i++];
      code = ((a & 0x1f) << 6) | (b & 0x3f);
    } else if ((a & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b = bytes[i++], d = bytes[i++];
      code = ((a & 0x0f) << 12) | ((b & 0x3f) << 6) | (d & 0x3f);
    } else if ((a & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b = bytes[i++], d = bytes[i++], e = bytes[i++];
      code = ((a & 7) << 18) | ((b & 0x3f) << 12) | ((d & 0x3f) << 6) | (e & 0x3f);
    } else code = 0xfffd;
    if (code <= 0xffff) result += String.fromCharCode(code);
    else {
      const point = code - 0x10000;
      result += String.fromCharCode(0xd800 + (point >> 10), 0xdc00 + (point & 0x3ff));
    }
  }
  return result;
}
function extractDexStrings(bytes: Uint8Array): string[] {
  if (bytes.length < 0x70 || bytes[0] !== 0x64 || bytes[1] !== 0x65 || bytes[2] !== 0x78 || bytes[3] !== 0x0a)
    return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fileSize = view.getUint32(32, true);
  const stringCount = view.getUint32(56, true);
  const stringOffset = view.getUint32(60, true);
  if (fileSize > bytes.length || fileSize < 0x70 || stringCount > 250000 ||
      stringOffset > fileSize || stringCount * 4 > fileSize - stringOffset)
    throw new Error("Tabla de cadenas DEX fuera de rango.");
  const output: string[] = [];
  for (let i = 0; i < stringCount; i++) {
    const dataOffset = view.getUint32(stringOffset + i * 4, true);
    if (dataOffset >= fileSize) continue;
    let cursor = readUleb128(bytes, dataOffset).next;
    const start = cursor;
    while (cursor < fileSize && bytes[cursor] !== 0) cursor++;
    if (cursor >= fileSize) continue;
    output.push(decodeUtf8(bytes.subarray(start, cursor)));
  }
  return output;
}
/**
 * Read DEX method_ids and resolve owner/name through type_ids and string_ids.
 * This is structural metadata only; it does not execute or decompile bytecode.
 */
function extractDexMethods(bytes: Uint8Array): string[] {
  if (bytes.length < 0x70 || bytes[0] !== 0x64 || bytes[1] !== 0x65 || bytes[2] !== 0x78 || bytes[3] !== 0x0a) return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fileSize = view.getUint32(32, true);
  const stringCount = view.getUint32(56, true);
  const stringOffset = view.getUint32(60, true);
  const typeCount = view.getUint32(64, true);
  const typeOffset = view.getUint32(68, true);
  const methodCount = view.getUint32(88, true);
  const methodOffset = view.getUint32(92, true);
  if (fileSize > bytes.length || fileSize < 0x70 ||
      stringCount > 250000 || stringOffset > fileSize || stringCount * 4 > fileSize - stringOffset ||
      typeCount > 250000 || typeOffset > fileSize || typeCount * 4 > fileSize - typeOffset ||
      methodCount > 500000 || methodOffset > fileSize || methodCount * 8 > fileSize - methodOffset)
    throw new Error("Tablas de métodos DEX fuera de rango.");
  const strings: string[] = [];
  for (let i = 0; i < stringCount; i++) {
    const dataOffset = view.getUint32(stringOffset + i * 4, true);
    if (dataOffset >= fileSize) { strings.push(""); continue; }
    let cursor = readUleb128(bytes, dataOffset).next;
    const start = cursor;
    while (cursor < fileSize && bytes[cursor] !== 0) cursor++;
    strings.push(cursor < fileSize ? decodeUtf8(bytes.subarray(start, cursor)) : "");
  }
  const typeDescriptors: string[] = [];
  for (let i = 0; i < typeCount; i++) {
    const stringIndex = view.getUint32(typeOffset + i * 4, true);
    typeDescriptors.push(strings[stringIndex] ?? "");
  }
  const found = new Set<string>();
  for (let i = 0; i < methodCount; i++) {
    const offset = methodOffset + i * 8;
    const classIndex = view.getUint16(offset, true);
    const nameIndex = view.getUint32(offset + 4, true);
    const owner = typeDescriptors[classIndex] ?? "";
    const name = strings[nameIndex] ?? "";
    if (!name) continue;
    if (/search|getMainPage|mainPage|load|loadLinks|loadEpisodes|loadLinks|extract|resolve|subtitle/i.test(name)) {
      const normalizedOwner = owner.startsWith("L") && owner.endsWith(";") ? owner.slice(1, -1).split("/").join(".") : owner;
      found.add((normalizedOwner ? normalizedOwner + "." : "") + name);
    }
  }
  return [...found].slice(0, 100);
}
interface DexProviderClass {
  name: string;
  superclass: string;
  interfaces: string[];
  methods: string[];
  signatures: string[];
  calls: string[];
  literals: string[];
  analyzedMethodBodies: number;
}
interface DexCodeSignals { calls: string[]; literals: string[]; analyzed: number; }
function inspectDexCode(bytes: Uint8Array, codeOffset: number, methodNames: Array<{ owner: string; name: string; signature?: string }>, strings: string[]): DexCodeSignals {
  if (!codeOffset) return { calls: [], literals: [], analyzed: 0 };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fileSize = view.getUint32(32, true);
  if (codeOffset + 16 > fileSize) throw new Error("code_item DEX fuera de rango.");
  const count = view.getUint32(codeOffset + 12, true);
  const start = codeOffset + 16;
  if (count > 2000000 || start + count * 2 > fileSize) throw new Error("Instrucciones DEX fuera de rango.");
  const calls = new Set<string>(), literals = new Set<string>();
  let pc = 0;
  const widthAt = (op: number): number => {
    if (op === 0x18) return 5;
    if (op === 0x29) return 2;
    if (op === 0x2a) return 3;
    if (op === 0x02 || op === 0x05 || op === 0x08 || op === 0x13 || op === 0x15 || op === 0x16 || op === 0x19 || op === 0x1a || op === 0x1c || op === 0x1f || op === 0x20 || op === 0x22 || op === 0x23 || (op >= 0x32 && op <= 0x3d) || (op >= 0x44 && op <= 0x6d) || (op >= 0xd0 && op <= 0xe2) || op === 0xfe || op === 0xff) return 2;
    if (op === 0x03 || op === 0x06 || op === 0x09 || op === 0x14 || op === 0x17 || op === 0x1b || op === 0x24 || op === 0x25 || op === 0x26 || op === 0x2b || op === 0x2c || (op >= 0x6e && op <= 0x72) || (op >= 0x74 && op <= 0x78) || op === 0xfc || op === 0xfd) return 3;
    if (op === 0xfa || op === 0xfb) return 4;
    if (op === 0x00 || op === 0x01 || op === 0x04 || op === 0x07 || (op >= 0x0a && op <= 0x12) || (op >= 0x1d && op <= 0x1e) || op === 0x21 || op === 0x27 || op === 0x28 || (op >= 0x2d && op <= 0x31) || (op >= 0x3e && op <= 0x43) || (op >= 0x7b && op <= 0x8f) || (op >= 0x90 && op <= 0xaf) || (op >= 0xb0 && op <= 0xcf)) return 1;
    return 1;
  };
  while (pc < count) {
    const unit = view.getUint16(start + pc * 2, true);
    if (unit === 0x0100) { const size = view.getUint16(start + (pc + 1) * 2, true); pc += 4 + size * 2; continue; }
    if (unit === 0x0200) { const size = view.getUint16(start + (pc + 1) * 2, true); pc += 2 + size * 4; continue; }
    if (unit === 0x0300) { const elementWidth = view.getUint16(start + (pc + 1) * 2, true); const low = view.getUint16(start + (pc + 2) * 2, true); const high = view.getUint16(start + (pc + 3) * 2, true); const bytesCount = (high * 0x10000 + low) * elementWidth; pc += 4 + Math.ceil(bytesCount / 2); continue; }
    const op = unit & 0xff;
    if (op === 0x1a && pc + 1 < count) { const index = view.getUint16(start + (pc + 1) * 2, true); const value = strings[index]; if (value && value.length <= 512) literals.add(value); }
    if (op === 0x1b && pc + 2 < count) { const index = view.getUint32(start + (pc + 1) * 2, true); const value = strings[index]; if (value && value.length <= 512) literals.add(value); }
    if (((op >= 0x6e && op <= 0x72) || (op >= 0x74 && op <= 0x78) || op === 0xfa || op === 0xfb) && pc + 1 < count) {
      const index = view.getUint16(start + (pc + 1) * 2, true); const target = methodNames[index];
      if (target) calls.add((target.owner.startsWith("L") && target.owner.endsWith(";") ? target.owner.slice(1, -1).split("/").join(".") : target.owner) + "." + target.name);
    }
    const width = widthAt(op); if (width < 1 || pc + width > count) break; pc += width;
  }
  return { calls: [...calls].slice(0, 100), literals: [...literals].slice(0, 100), analyzed: 1 };
}
function extractDexProviderClasses(bytes: Uint8Array): DexProviderClass[] {
  if (bytes.length < 0x70 || bytes[0] !== 0x64 || bytes[1] !== 0x65 || bytes[2] !== 0x78 || bytes[3] !== 0x0a) return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fileSize = view.getUint32(32, true);
  const stringCount = view.getUint32(56, true), stringOffset = view.getUint32(60, true);
  const typeCount = view.getUint32(64, true), typeOffset = view.getUint32(68, true);
  const protoCount = view.getUint32(72, true), protoOffset = view.getUint32(76, true);
  const methodCount = view.getUint32(88, true), methodOffset = view.getUint32(92, true);
  const classCount = view.getUint32(96, true), classOffset = view.getUint32(100, true);
  const validTable = (count: number, offset: number, width: number, max: number) =>
    count <= max && offset <= fileSize && count * width <= fileSize - offset;
  if (fileSize > bytes.length || fileSize < 0x70 ||
      !validTable(stringCount, stringOffset, 4, 250000) ||
      !validTable(typeCount, typeOffset, 4, 250000) ||
      !validTable(protoCount, protoOffset, 12, 250000) ||
      !validTable(methodCount, methodOffset, 8, 500000) ||
      !validTable(classCount, classOffset, 32, 100000)) throw new Error("Tablas class_defs DEX fuera de rango.");
  const strings: string[] = [];
  for (let i = 0; i < stringCount; i++) {
    const at = view.getUint32(stringOffset + i * 4, true);
    if (at >= fileSize) { strings.push(""); continue; }
    let cursor = readUleb128(bytes, at).next, start = cursor;
    while (cursor < fileSize && bytes[cursor] !== 0) cursor++;
    strings.push(cursor < fileSize ? decodeUtf8(bytes.subarray(start, cursor)) : "");
  }
  const types = Array.from({ length: typeCount }, (_, i) => strings[view.getUint32(typeOffset + i * 4, true)] ?? "");
  const readableType = (descriptor: string): string => {
    const primitives: Record<string, string> = { V: "void", Z: "boolean", B: "byte", S: "short", C: "char", I: "int", J: "long", F: "float", D: "double" };
    let dimensions = 0;
    while (descriptor[dimensions] === "[") dimensions++;
    const base = descriptor.slice(dimensions);
    return (primitives[base] ?? normalize(base)) + "[]".repeat(dimensions);
  };
  const prototypes = Array.from({ length: protoCount }, (_, i) => {
    const at = protoOffset + i * 12;
    const returnType = readableType(types[view.getUint32(at + 4, true)] ?? "?");
    const parametersOffset = view.getUint32(at + 8, true);
    const parameters: string[] = [];
    if (parametersOffset) {
      if (parametersOffset + 4 > fileSize) throw new Error("Lista de parámetros DEX fuera de rango.");
      const count = view.getUint32(parametersOffset, true);
      if (count > 1024 || parametersOffset + 4 + count * 2 > fileSize) throw new Error("Lista de parámetros DEX inválida.");
      for (let j = 0; j < count; j++) parameters.push(readableType(types[view.getUint16(parametersOffset + 4 + j * 2, true)] ?? "?"));
    }
    return "(" + parameters.join(", ") + "): " + returnType;
  });
  const methodNames = Array.from({ length: methodCount }, (_, i) => {
    const at = methodOffset + i * 8, owner = types[view.getUint16(at, true)] ?? "";
    const proto = view.getUint16(at + 2, true), name = strings[view.getUint32(at + 4, true)] ?? "";
    return { owner, name, signature: (owner ? normalize(owner) + "." : "") + name + (prototypes[proto] ?? "(?): ?") };
  });
  const normalize = (descriptor: string) => descriptor.startsWith("L") && descriptor.endsWith(";")
    ? descriptor.slice(1, -1).split("/").join(".") : descriptor;
  const output: DexProviderClass[] = [];
  for (let i = 0; i < classCount; i++) {
    const at = classOffset + i * 32;
    const classIndex = view.getUint32(at, true), superIndex = view.getUint32(at + 8, true);
    const interfacesOffset = view.getUint32(at + 12, true);
    const dataOffset = view.getUint32(at + 24, true);
    const descriptor = types[classIndex] ?? "";
    const superclass = superIndex === 0xffffffff ? "" : types[superIndex] ?? "";
    const interfaces: string[] = [];
    if (interfacesOffset > 0) {
      if (interfacesOffset + 4 > fileSize) throw new Error("Lista de interfaces DEX fuera de rango.");
      const count = view.getUint32(interfacesOffset, true);
      if (count > 10000 || interfacesOffset + 4 + count * 2 > fileSize) throw new Error("Lista de interfaces DEX inválida.");
      for (let j = 0; j < count; j++) interfaces.push(types[view.getUint16(interfacesOffset + 4 + j * 2, true)] ?? "");
    }
    const providerBase = /MainAPI/i.test(superclass) || interfaces.some(name => /MainAPI/i.test(name));
    const methods: string[] = [];
    const signatures: string[] = [];
    const calls = new Set<string>(), literals = new Set<string>();
    let analyzedMethodBodies = 0;
    if (dataOffset > 0 && dataOffset < fileSize) {
      let cursor = dataOffset;
      const staticFields = readUleb128(bytes, cursor); cursor = staticFields.next;
      const instanceFields = readUleb128(bytes, cursor); cursor = instanceFields.next;
      const directMethods = readUleb128(bytes, cursor); cursor = directMethods.next;
      const virtualMethods = readUleb128(bytes, cursor); cursor = virtualMethods.next;
      const totalFields = staticFields.value + instanceFields.value;
      const totalMethods = directMethods.value + virtualMethods.value;
      if (totalFields > 100000 || totalMethods > 100000) throw new Error("class_data DEX excede límites.");
      for (let j = 0; j < totalFields; j++) {
        const diff = readUleb128(bytes, cursor); cursor = diff.next;
        const access = readUleb128(bytes, cursor); cursor = access.next;
      }
      const readEncodedMethods = (count: number) => {
        let methodIndex = 0;
        for (let j = 0; j < count; j++) {
          const diff = readUleb128(bytes, cursor); cursor = diff.next; methodIndex += diff.value;
          const access = readUleb128(bytes, cursor); cursor = access.next;
          const code = readUleb128(bytes, cursor); cursor = code.next;
          const method = methodNames[methodIndex];
          if (method && method.name) { methods.push(method.name); if (/search|load|mainPage|episode|link|subtitle/i.test(method.name) && method.signature) signatures.push(method.signature); }
          if (code.value && (providerBase || /^(search|load|loadMainPage|loadLinks|loadEpisodes|getMainPage)$/i.test(method?.name ?? ""))) {
            analyzedMethodBodies++;
            const signals = inspectDexCode(bytes, code.value, methodNames, strings);
            signals.calls.forEach(value => calls.add(value));
            signals.literals.forEach(value => literals.add(value));
          }
        }
      };
      readEncodedMethods(directMethods.value);
      readEncodedMethods(virtualMethods.value);
    }
    const providerMethods = [...new Set(methods)].filter(name => /^(search|load|loadMainPage|loadLinks|loadEpisodes|getMainPage)$/i.test(name));
    const relevant = providerBase || providerMethods.length > 0;
    if (relevant) output.push({
      name: normalize(descriptor),
      superclass: normalize(superclass),
      interfaces: interfaces.map(normalize).slice(0, 12),
      methods: [...new Set(methods)].filter(name => /search|load|mainPage|episode|link|subtitle/i.test(name)).slice(0, 24),
      signatures: [...new Set(signatures)].slice(0, 24),
      calls: [...calls].slice(0, 80),
      literals: [...literals].slice(0, 80),
      analyzedMethodBodies,
    });
    if (output.length >= 60) break;
  }
  return output;
}
function validateZipExpansion(bytes: Uint8Array): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const min = Math.max(0, bytes.length - 65557);
  let end = -1;
  for (let i = bytes.length - 22; i >= min; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("No se encontró el directorio central ZIP.");
  const entries = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  let offset = view.getUint32(end + 16, true);
  if (entries > 2000 || offset + directorySize > bytes.length)
    throw new Error("El índice ZIP supera los límites admitidos.");
  let expanded = 0;
  for (let i = 0; i < entries; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50)
      throw new Error("Directorio central ZIP inválido.");
    const uncompressed = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    if (uncompressed === 0xffffffff) throw new Error("ZIP64 todavía no está admitido para el análisis.");
    expanded += uncompressed;
    if (expanded > MAX_UNPACKED_BYTES) throw new Error("El contenido expandido supera el límite de seguridad de 48 MB.");
    offset += 46 + nameLength + extraLength + commentLength;
  }
}
function bytesToText(bytes: Uint8Array): string {
  // The inspected DEX identifiers and API descriptors are ASCII-compatible.
  // Decode in chunks to avoid argument-count limits on large byte arrays.
  let output = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    output += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 8192, bytes.length)));
  }
  return output;
}
export async function analyzeAndroidCloudStreamPlugin(url: string): Promise<AndroidPluginAnalysis> {
  if (!/^https:\/\//i.test(url)) throw new Error("El archivo .cs3 debe tener una URL HTTPS.");
  const response = await fetch(url, { headers: { Accept: "application/octet-stream, application/zip" } });
  if (!response.ok) throw new Error("No se pudo descargar el plugin: HTTP " + response.status);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > MAX_ARCHIVE_BYTES) throw new Error("El plugin supera el límite de 12 MB para el análisis.");
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.byteLength > MAX_ARCHIVE_BYTES) throw new Error("El plugin supera el límite de 12 MB para el análisis.");
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b)
    throw new Error("El archivo no parece un paquete .cs3 ZIP válido.");
  validateZipExpansion(buffer);
  let entries: Record<string, Uint8Array>;
  try { entries = unzipSync(buffer); }
  catch { throw new Error("El paquete ZIP está dañado o usa una compresión no compatible."); }
  const names = Object.keys(entries);
  const dexFiles = names.filter(name => /(^|\/)classes(?:\d+)?\.dex$/i.test(name));
  const classFiles = names.filter(name => /\.class$/i.test(name)).length;
  const total = names.reduce((sum, name) => sum + entries[name].byteLength, 0);
  if (total > MAX_UNPACKED_BYTES) throw new Error("El contenido expandido supera el límite de seguridad de 48 MB.");
  if (!dexFiles.length && !classFiles)
    throw new Error("El ZIP no contiene classes.dex ni archivos .class reconocibles.");
  const textParts = names.filter(name => /\.(dex|class|xml|json|properties)$/i.test(name))
    .map(name => bytesToText(entries[name]));
  const dexStrings = dexFiles.flatMap(name => extractDexStrings(entries[name]));
  const detectedMethods = [...new Set(dexFiles.flatMap(name => extractDexMethods(entries[name])))].slice(0, 100);
  const providerClasses = dexFiles.flatMap(name => extractDexProviderClasses(entries[name])).slice(0, 60);
  const detectedCalls = [...new Set(providerClasses.flatMap(item => item.calls))].slice(0, 100);
  const providerMethodSignatures = [...new Set(providerClasses.flatMap(item => item.signatures))].slice(0, 100);
  const stringLiterals = [...new Set(providerClasses.flatMap(item => item.literals))].slice(0, 100);
  const networkEndpoints = [...new Set(stringLiterals.flatMap(value => {
    const matches = value.match(/https?:\/\/[^\s"'<>]+|\/(?:api|search|movie|series|episode|source|stream|v\d+)[^\s"'<>]*/gi) ?? [];
    return matches.map(item => item.replace(/[),;]+$/, "").slice(0, 240));
  }))].slice(0, 40);
  const analyzedMethodBodies = providerClasses.reduce((sum, item) => sum + item.analyzedMethodBodies, 0);
  // Keep raw scans for class/XML metadata, but prefer decoded DEX identifiers and literals.
  const text = [...textParts, ...dexStrings].join("\n");
  const capabilities = patterns.filter(([, regex]) => regex.test(text)).map(([name]) => name);
  const androidApis = apiPatterns.filter(([, regex]) => regex.test(text)).map(([name]) => name);
  const packages = [...new Set([...text.matchAll(/L([a-zA-Z0-9_/$]+);/g)]
    .map(match => match[1].replace(/\//g, ".").split(".").slice(0, 4).join("."))
    .filter(name => name.includes(".")).slice(0, 100))].slice(0, 20);
  const complexity = androidApis.includes("android.webkit") || capabilities.includes("WebView / navegador")
    ? "high" : androidApis.length >= 4 || capabilities.length >= 6 ? "high"
    : androidApis.length >= 2 || capabilities.length >= 3 ? "medium" : "low";
  const allProviderMethods = providerClasses.flatMap(item => item.methods);
  const methodCorpus = [...detectedMethods, ...allProviderMethods].join(" ");
  const operationCoverage = {
    catalog: /getMainPage|mainPage|loadMainPage/i.test(methodCorpus),
    search: /search/i.test(methodCorpus),
    details: /load$/i.test(methodCorpus),
    episodes: /loadEpisodes/i.test(methodCorpus),
    sources: /loadLinks|extractLinks|resolve/i.test(methodCorpus),
  };
  const portabilityFindings: string[] = [];
  const callCorpus = detectedCalls.join(" ");
  if (/okhttp3?\.|retrofit2\.|ktor\.client/i.test(callCorpus + " " + text)) portabilityFindings.push("Red HTTP: requiere sustituir el cliente Android por el transporte HTTP de Roku.");
  if (/org\.jsoup|Jsoup|Document\.select|\.select\\(/i.test(callCorpus + " " + text)) portabilityFindings.push("Parseo HTML: requiere portar selectores y extracción de datos a un parser compatible.");
  if (/android\.webkit|WebView|evaluateJavascript/i.test(callCorpus + " " + text)) portabilityFindings.push("WebView detectado: no se puede ejecutar directamente en Roku; necesita una implementación alternativa.");
  if (/Cookie|CookieJar|CookieManager/i.test(callCorpus + " " + text)) portabilityFindings.push("Gestión de cookies/sesión: requiere una capa de sesión compatible.");
  if (/Gson|Moshi|org\.json|serialization/i.test(callCorpus + " " + text)) portabilityFindings.push("Parseo JSON detectado: mapear modelos y respuestas a los tipos de datos Roku.");
  if (networkEndpoints.length) portabilityFindings.push(networkEndpoints.length + " posibles endpoints extraídos; deben validarse y documentarse antes de configurar un adaptador.");
  const hasCoreOperations = operationCoverage.search && operationCoverage.sources;
  const portabilityAssessment = !providerClasses.length || !Object.values(operationCoverage).some(Boolean)
    ? "insufficient-signals" as const
    : hasCoreOperations && !/android\.webkit|WebView/i.test(callCorpus + " " + text)
      ? "adapter-candidate" as const : "manual-port-required" as const;
  const recommendation = portabilityAssessment === "adapter-candidate"
    ? "Candidato a port mediante adaptador: revisar manualmente las operaciones detectadas y validar respuestas de red. El análisis no genera código ejecutable."
    : complexity === "high"
      ? "Port manual por módulos: reemplazar dependencias Android/WebView, cookies y parseo antes de integrar el proveedor."
      : "Completar el mapa de operaciones y dependencias. No se ha demostrado todavía que el plugin pueda convertirse automáticamente.";
  const fileName = decodeURIComponent(url.split("/").pop()?.split("?")[0] || "plugin.cs3");
  return { fileName, archiveBytes: buffer.byteLength, dexFiles, classFiles, packages, capabilities, androidApis, detectedMethods, providerMethodSignatures, providerClasses, detectedCalls, stringLiterals, networkEndpoints, analyzedMethodBodies, operationCoverage, portabilityFindings, portabilityAssessment, complexity, recommendation };
}

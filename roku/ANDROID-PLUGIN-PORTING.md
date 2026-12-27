# Importador de repositorios Android CloudStream para Roku

La app puede leer el formato estándar de repositorio Android CloudStream:

- `repo.json`: `name`, `description`, `manifestVersion`, `pluginLists`.
- `plugins.json`: metadatos `name`, `internalName`, `url`, `version`, `apiVersion`, autores, descripción, idioma, tipos, icono y hash/tamaño.
- Las URL relativas se resuelven contra el repositorio y se exige HTTPS.

## Qué hace la importación Roku

Lee y normaliza el catálogo de plugins y genera un informe por extensión. Identifica los archivos Android `.cs3` como plugins que requieren portabilidad.

## Qué no puede convertir automáticamente todavía

Los archivos `.cs3` contienen código JVM/DEX y dependencias Android. Roku RSG 2.0 no ejecuta esos binarios ni sus APIs Android. La lógica Kotlin de cada proveedor (búsqueda, scraping, extracción de streams, cookies, WebView, etc.) requiere un adaptador Roku equivalente. No se ejecuta ni se evalúa código remoto en la TV.

La arquitectura de conversión puede automatizar metadatos y, en una etapa posterior, generar adaptadores a partir de una especificación declarativa de API; la conversión general de Kotlin/DEX a Roku no es realista ni segura.

## Contrato portable opcional (Roku Adapter v1)

Un repositorio puede añadir un campo `portableAdapter` a la entrada de un proveedor en `plugins.json`. El importador valida ese contrato y genera una configuración compatible con el adaptador HTTP JSON de Roku. No intenta traducir bytecode.

```json
{
  "name": "Mi proveedor",
  "internalName": "MiProveedor",
  "url": "https://example.org/plugin.cs3",
  "version": 1,
  "apiVersion": 1,
  "status": 1,
  "portableAdapter": {
    "id": "mi-proveedor",
    "name": "Mi proveedor",
    "baseUrl": "https://api.example.org",
    "endpoints": {
      "home": "v1/home",
      "search": "v1/search",
      "episodes": "v1/episodes",
      "sources": "v1/sources"
    },
    "headers": { "Accept": "application/json" },
    "timeoutMs": 12000
  }
}
```

El API debe responder con el contrato Roku descrito en `src/services/http-json-provider.ts`: filas de inicio, resultados de búsqueda, episodios y fuentes como JSON. Los endpoints son rutas relativas; la base debe ser HTTPS.

### Estado de esta etapa

- Importación de repositorio Android y metadatos: implementada.
- Detección/validación de `portableAdapter` y generación de configuración: implementada.
- Ejecución de proveedores con ese contrato y persistencia de configuraciones importadas: siguiente etapa.
- Traducción automática de Kotlin/DEX arbitrario: no soportada; requiere reescritura/port específico.

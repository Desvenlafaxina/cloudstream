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

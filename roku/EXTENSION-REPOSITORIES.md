# Repositorios de extensiones CloudStream Roku

La edición Roku no puede ejecutar extensiones Android `.cs3`/DEX. Los repositorios Roku deben publicar un índice JSON HTTPS con proveedores adaptados a Roku.

## Índice del repositorio

```json
{
  "name": "Mi repositorio Roku",
  "extensions": [
    {
      "id": "mi-proveedor",
      "name": "Mi proveedor",
      "description": "Catálogo y streams desde una API compatible",
      "version": "1.0.0",
      "providerType": "json-api",
      "manifestUrl": "./mi-proveedor.json"
    }
  ]
}
```

## Seguridad y compatibilidad

- La URL del índice y el manifest deben ser HTTPS.
- Roku no evalúa ni ejecuta JavaScript descargado de terceros.
- `providerType` actualmente admite `json-api`; cada proveedor necesita un adaptador Roku compatible.
- El formato Android original no es compatible sin portarlo a Roku.
- El índice debe ser JSON válido y contener `name` y `extensions`.

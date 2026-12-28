# StreamBox para Roku

StreamBox es una aplicación nativa para Roku SceneGraph 2.0 escrita en TypeScript. Vive en `roku/` y no reemplaza ni convierte la aplicación Android de CloudStream.

## Plataformas y qué se puede ejecutar

- **Windows 10/11:** sirve para instalar dependencias, ejecutar las comprobaciones, compilar y generar el ZIP de Roku. El ZIP de Roku no es un ejecutable de Windows.
- **Roku OS 16.0:** es el destino de la aplicación. La interfaz, el mando, los códecs y la reproducción se deben validar en un Roku físico.
- **Roku SDK simulator / `rk dev`:** si tienes un simulador Roku compatible configurado, el comando de desarrollo puede desplegar ahí; no es un reproductor web ni un emulador genérico de Roku para Windows.

Requisitos de desarrollo: Node.js 24 o posterior y pnpm 11 o posterior.

## Preparar y comprobar desde Windows

Abre PowerShell en la carpeta `roku`:

```powershell
corepack enable
corepack prepare pnpm@11 --activate
pnpm install
pnpm run check
```

`pnpm run check` ejecuta la guardia de regresión, el chequeo de tipos y la compilación. Si solo quieres compilar, usa `pnpm build`. Para el flujo de desarrollo/despliegue del SDK, usa `pnpm dev` con un dispositivo o simulador Roku configurado.

El resultado de compilación se genera en `dist-build/`. El ZIP sideload instalable se genera como `dist-build/cloudstream-roku-sideload.zip` en CI. El artefacto de GitHub Actions contiene ese ZIP.

## Instalar en Roku

1. Conecta el Roku y la PC a la misma red local.
2. Activa Developer Mode en el Roku y anota la dirección IP y la contraseña de instalación.
3. Abre desde la PC la dirección de Developer Application Installer del Roku.
4. Selecciona el archivo `cloudstream-roku-sideload.zip` y pulsa Install.
5. Comprueba inicio, navegación con mando, apertura de fichas y reproducción en el televisor.

No se instala el ZIP desde una memoria USB: la instalación sideload se realiza desde el instalador web del Roku.

## Catálogos y proveedores

Los proveedores nativos incluidos en esta rama son:

- **GnulaHD**
- **AnimeAV**
- **LaMovie**
- **Catálogo General**, que consulta proveedores registrados y reúne coincidencias/episodios cuando el proveedor de origen lo permite.
- **Proveedores JSON importados**, para servicios propios o APIs que tengas autorización de utilizar.

La presencia de un proveedor en el catálogo no garantiza que siempre entregue enlaces. Los sitios pueden cambiar, bloquear peticiones o devolver reproductores que Roku no admite. LaMovie y Catálogo General necesitan validación con respuestas reales; los tests estáticos y la compilación no sustituyen esa prueba.

Invidious y Dailymotion no se eliminan de configuraciones JSON importadas, pero eso no significa que exista un adaptador Roku nativo verificado para ellos. Los complementos Android `.cs3`/DEX no se ejecutan directamente en Roku: requieren una adaptación específica. No se debe eludir DRM, muros de acceso ni restricciones de contenido.

## Interfaz y reproducción

- Inicio con estanterías horizontales, categorías y foco visible para mando.
- Búsqueda, Mi biblioteca, extensiones y ajustes.
- Ficha de título con selección explícita de episodios y fuentes compatibles.
- Reproductor nativo Roku para fuentes directas HLS/MP4 admitidas por el dispositivo, con controles de reproducción, búsqueda, audio y subtítulos cuando el stream publica esas pistas.
- Favoritos e historial guardados en el registro local de Roku.

## Límites de verificación

CI puede verificar TypeScript, regresiones de código, empaquetado y manifest. No puede demostrar que una web externa siga funcionando ni que el televisor acepte cada stream. Antes de considerar una versión como definitiva hay que instalarla en el Roku real y comprobar con el mando: inicio, rail lateral, categorías, estanterías, búsqueda, fichas, episodios, fuentes, pausa, avance/retroceso, audio, subtítulos y retorno al contenido.

El paquete Roku no puede ejecutarse como programa nativo de Windows. En Windows se comprueba y compila; la ejecución real se hace en Roku o en un simulador Roku compatible.

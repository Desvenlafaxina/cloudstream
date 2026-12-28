# StreamBox para Roku

StreamBox es una aplicación nativa para Roku SceneGraph 2.0 escrita en TypeScript. Vive en `roku/`; no es una aplicación web ni una app Android convertida.

## Cómo probarlo desde Windows sin ir a la sala

La opción fiel es **Roku Cloud Emulator (RCE)**: ejecuta Roku OS en un dispositivo virtual remoto y muestra la pantalla del televisor en Chrome junto a un mando virtual. Usa el mando en pantalla o el teclado para navegar (flechas), seleccionar (Enter), volver (Esc) y regresar al inicio (Home). Así puedes instalar el mismo ZIP de StreamBox y probar la interfaz y el reproductor desde tu PC.

RCE está en despliegue gradual. Necesitas que tu cuenta de desarrollador tenga acceso (propietario raíz, Admin, Cloud Emulator user o Cloud Manager). La documentación actual de Roku indica una prueba gratuita de 10 horas para crear y ejecutar un único dispositivo. RCE admite dispositivos virtuales basados en EE. UU.; para configurar un dispositivo desde fuera de EE. UU., Roku indica usar una VPN con salida estadounidense. Además, los proveedores de streaming deben aceptar conexiones desde la región de EE. UU. El acceso y la prueba dependen de tu cuenta.

### Preparar el proyecto en Windows

Requisitos: Windows 10/11, Node.js 24 o posterior, pnpm 11 y PowerShell 7.

Abre PowerShell en esta carpeta `roku`:

```powershell
corepack enable
corepack prepare pnpm@11 --activate
pnpm install
pnpm run check
```

`pnpm run check` ejecuta la guardia de regresión y `rk build`. El compilador de RSG 2.0 valida los tipos como parte de la compilación. Para compilar solamente: `pnpm build`.

El paquete sideload de Roku se genera en `dist-build/cloudstream-roku-sideload.zip` (en CI se publica como artefacto `cloudstream-roku-sideload`). Este ZIP no es un ejecutable de Windows.

### Crear el televisor virtual

1. Inicia sesión en Roku Developer Launchpad con tu cuenta de desarrollador.
2. Si aparece **Cloud Emulator**, ábrelo. Si no aparece, tu cuenta todavía no tiene acceso al despliegue gradual; solicita acceso a Roku Partner Success.
3. Crea un dispositivo de tipo **TV** y ejecútalo con firmware **Roku OS 16.0 o posterior**. StreamBox usa RSG 2.0; un firmware anterior no puede ejecutar la app.
4. Abre **View device**. Completa la activación inicial y guarda un snapshot para no repetirla.
5. En el Device Viewer, activa **Dev Mode**.
6. Genera un Personal Access Token desde la pestaña **Tokens**.
7. Copia el **Instance API URL** del dispositivo; el UUID es la parte que identifica la instancia.

RCE es una emulación oficial en la nube, no un emulador Roku local. No está diseñado para medir rendimiento, memoria o comportamiento dependiente de hardware. La prueba de vídeo, códecs y rendimiento final debe confirmarse en el Roku físico.

### Instalar StreamBox en el televisor virtual

Descarga el ZIP sideload de CI o genera uno localmente. Desde PowerShell 7, dentro de `roku/`, ejecuta:

```powershell
pwsh -File .\scripts\deploy-rce.ps1 -InstanceUuid "UUID_DE_TU_INSTANCIA" -ZipPath ".\dist-build\cloudstream-roku-sideload.zip"
```

El script solicita el token RCE y la contraseña de Developer Mode de forma oculta; no los guarda en el repositorio ni en un archivo. Después, revisa el mensaje de instalación en el Device Viewer. Roku advierte que el instalador puede responder HTTP 200 incluso cuando la instalación funcional falla.

Con la app instalada, usa el mando virtual o el teclado del Device Viewer: flechas para navegar, Enter para OK, Esc para volver y Home para el inicio de Roku.

### Qué se valida en cada entorno

- **RCE desde PC:** ejecución del paquete Roku, interfaz SceneGraph, navegación con mando, apertura de fichas, selección de episodios, llamadas a proveedores y reproducción de streams que el entorno virtual admita.
- **Roku físico:** rendimiento real, memoria, compatibilidad específica del modelo, audio/códecs y comportamiento de red del televisor.

Si tu cuenta no tiene acceso a RCE, Windows todavía permite ejecutar las pruebas y compilar, pero no existe un emulador Roku local oficial que ejecute el firmware de Roku. No se debe confundir una vista previa web con la ejecución de la app nativa.

## Catálogos y proveedores

Los proveedores nativos incluidos son:
- **GnulaHD**
- **AnimeAV**
- **LaMovie**
- **Catálogo General**, que consulta proveedores registrados y reúne coincidencias/episodios cuando el proveedor de origen lo permite.
- **Proveedores JSON importados**, para servicios propios o APIs que tengas autorización de utilizar.

Que un proveedor aparezca en el catálogo no garantiza que siempre entregue enlaces. Los sitios pueden cambiar, bloquear peticiones o devolver reproductores que Roku no admite. LaMovie y Catálogo General necesitan validación con respuestas reales; los tests estáticos y la compilación no sustituyen esa prueba.

Invidious y Dailymotion no se eliminan de configuraciones JSON importadas, pero eso no significa que exista un adaptador Roku nativo verificado para ellos. Los complementos Android `.cs3`/DEX no se ejecutan directamente en Roku: requieren una adaptación específica. No se debe eludir DRM, muros de acceso ni restricciones de contenido.

## Interfaz y reproducción

- Inicio con estanterías horizontales, categorías y foco visible para mando.
- Búsqueda, Mi biblioteca, extensiones y ajustes.
- Ficha de título con selección explícita de episodios y fuentes compatibles.
- Reproductor nativo Roku para fuentes directas HLS/MP4 admitidas por el dispositivo, con controles de reproducción, búsqueda, audio y subtítulos cuando el stream publica esas pistas.
- Favoritos e historial guardados en el registro local de Roku.

## Límites de verificación

CI puede verificar TypeScript, regresiones de código, empaquetado y manifest. RCE permite pruebas funcionales desde PC, pero no reemplaza la validación final en hardware. Antes de considerar una versión definitiva hay que comprobar inicio, rail lateral, categorías, estanterías, búsqueda, fichas, episodios, fuentes, pausa, avance/retroceso, audio, subtítulos y retorno al contenido.

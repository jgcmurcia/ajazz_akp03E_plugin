# Gen Suite para AJAZZ AKP03E

![Seis teclas con CPU, servidor, selector de servicios, audio, reloj de Nueva York y luces. Debajo hay tres ruletas.](assets/cover.png)

**[Descargar los siete plugins · ZIP 0.2.1](dist/GenSuite_AJAZZ_0.2.1.zip?raw=true)** · [Instalación](#instalación) · [Descargas individuales](#elige-tus-teclas) · [SHA-256](dist/SHA256SUMS.txt) · [Desarrollo](docs/Desarrollo.md)

¿Se ha quedado sin espacio el servidor? ¿Qué auriculares están sonando? ¿Cuánto falta para que abra Wall Street? Una tecla puede darte la respuesta y dejar el monitor libre para lo que estás haciendo.

Gen Suite reúne **34 acciones en siete plugins independientes** para Stream Dock en Windows 10 y 11 x64. Instala solo lo que uses. Para probar una tecla sin cuentas, claves ni conexión a Internet, empieza por el reloj de **GenMarkets**.

> [!NOTE]
> **Versión de prueba para AJAZZ Stream Dock.** Los módulos de Node requieren el motor Node 20 de la aplicación y declaran la versión mínima 3.10.188.226. Hemos probado el software con un simulador del protocolo y un servidor Linux de prueba. Falta validar en Windows con un AKP03E físico. Las imágenes se han generado con datos ficticios.

## Instalación

1. **Descarga el [ZIP de Gen Suite](dist/GenSuite_AJAZZ_0.2.1.zip?raw=true)** y extrae su contenido. Abre `INICIO.html` para consultar la guía local y los asistentes de configuración.
2. En la carpeta `plugins`, abre **`io.gendeck.genmarkets.sdPlugin`** con Stream Dock AJAZZ. Si la nueva categoría no aparece, reinicia la aplicación desde la bandeja del sistema.
3. Arrastra **Mercados · lista y reloj** a una tecla con pantalla. Mantén el icono predeterminado. Verás **NYSE** y una cuenta atrás hasta la siguiente apertura o cierre de la sesión ordinaria.
4. Si quieres ver precios, marca uno o más instrumentos en el editor, pulsa **Guardar** y toca la tecla para cambiar de vista. Repite la instalación con los demás módulos que te interesen.

Si solo quieres un instalador, usa la tabla. Conserva su nombre completo y la extensión `.sdPlugin`. Si GitHub muestra la ficha del archivo, pulsa **Download raw file**.

## Elige tus teclas

| Quiero… | Plugin y guía | Acciones | Descarga |
|---|---|---:|---|
| Ver qué pasa en Linux, Docker, los discos, la red y el SAI | [**GenServer**](docs/GenServer.md) | 1 | [GenServer.sdPlugin](dist/io.gendeck.genserver.sdPlugin?raw=true) |
| Seguir ocho instrumentos, la variación diaria y el reloj de Nueva York | [**GenMarkets**](docs/GenMarkets.md) | 1 | [GenMarkets.sdPlugin](dist/io.gendeck.genmarkets.sdPlugin?raw=true) |
| Alternar entre tres salidas de audio y usar una ruleta para el volumen | [**GenAudio**](docs/Controles.md#genaudio) | 5 | [GenAudio.sdPlugin](dist/io.gendeck.genaudio.sdPlugin?raw=true) |
| Ver CPU, RAM, GPU, temperaturas disponibles, VRAM, red y disco | [**GenMonitor**](docs/Controles.md#genmonitor) | 1 | [GenMonitor.sdPlugin](dist/io.gendeck.genmonitor.sdPlugin?raw=true) |
| Recorrer hasta 64 servicios, importar Heimdall y abrir favoritos | [**GenHub**](docs/Controles.md#genhub) | 3 | [GenHub.sdPlugin](dist/io.gendeck.genhub.sdPlugin?raw=true) |
| Usar 24 atajos de Windows en 12 teclas y tres controles de ruleta | [**GenPC**](docs/Controles.md#genpc) | 15 | [GenPC.sdPlugin](dist/io.gendeck.genpc.sdPlugin?raw=true) |
| Regular luces, controlar dispositivos o activar un flujo de n8n | [**GenDock**](docs/Controles.md#gendock) | 8 | [GenDock.sdPlugin](dist/io.gendeck.gendock.sdPlugin?raw=true) |

![Teclas de ejemplo de GenAudio, GenMonitor, GenHub, GenPC y GenDock](assets/keys.png)

## Una tecla, varias vistas

![Seis vistas del servidor Linux y seis ejemplos de mercados con minigráficas y reloj](assets/telemetry.png)

En **GenServer** y **GenMarkets**, toca para avanzar. Mantén pulsado **0,8 segundos** y suelta para fijar la vista. Aparecerá un asterisco. Repite el gesto para liberarla.

### GenServer

Configura [un alias de OpenSSH](docs/GenServer.md#conexión) y elige una vista inicial. El lector se ejecuta en Linux con Python 3 y termina al entregar las métricas. Puedes consultar hasta tres puntos de montaje y añadir lecturas de NUT y Scrutiny.

- Si se degrada un RAID de Linux, la tecla salta a **Salud**. Si has fijado otra vista, una franja roja te avisa sin cambiar de pantalla.
- Un guion indica que falta una lectura. Si el SAI solo informa de tensión, verás voltios en la fila de batería.
- Las consultas se detienen al ocultar la última tecla de ese servidor. Para las alertas permanentes, mantén tu sistema de monitorización habitual.

### GenMarkets

El reloj NYSE se calcula en el equipo con la zona de Nueva York y el [calendario incluido para 2026–2028](docs/GenMarkets.md#calendario-local). Puedes dejarlo en una tecla y dedicar otra a una selección de instrumentos.

- **Metales** · Futuros de oro y plata.
- **Cripto y divisas** · BTC, BNB y HBAR en dólares, además de EUR/USD.
- **Índices** · Nasdaq Composite y S&P 500.

Prueba una rotación de **10 segundos** y una actualización de **2 minutos**. La rotación cambia la pantalla. La actualización controla cuándo se solicita un precio nuevo. Las teclas comparten los datos de cada símbolo.

Los precios de Yahoo Finance son orientativos y pueden tener retraso. Comprueba la hora UTC o la antigüedad en ámbar. [Qué representa cada cifra y cómo se calcula](docs/GenMarkets.md#cómo-leer-una-tecla).

## Un perfil para seis teclas y tres ruletas

| Posición | Izquierda | Centro | Derecha |
|---|---|---|---|
| Fila superior | GenMonitor · PC | GenServer · Linux | GenHub · servicios |
| Fila inferior | GenAudio · salidas | GenMarkets · NYSE | GenDock · luces |
| Ruletas | GenAudio · volumen y silencio | GenHub · elegir y abrir | GenDock · brillo y encendido |

En otra página puedes colocar los [atajos de GenPC](docs/Controles.md#genpc). Prueba primero **Escritorio / Vista de tareas**. La tecla 06 bloquea el equipo con un toque y solicita la suspensión al mantenerla al menos 1,5 segundos y soltar.

## Antes de conectar tus servicios

| Módulo | Qué necesita y qué comunica |
|---|---|
| GenServer | OpenSSH de Windows, una clave configurada y Python 3.9 o posterior en Linux. Revisa el [lector](plugins/GenServer/io.gendeck.genserver.sdPlugin/plugin/collect.py) y verifica la huella del servidor. |
| GenMarkets | Solo el reloj funciona sin Internet. Las cotizaciones envían a Yahoo Finance el símbolo que se muestra. |
| GenHub | Abre en el navegador la dirección que elijas. Puedes preparar la lista con el [asistente local](helpers/GenHub.html?raw=true). |
| GenDock | Los destinos empiezan vacíos. Utiliza el [generador local](helpers/GenDock.html?raw=true) y prueba primero la notificación de Home Assistant. |
| GenAudio, GenMonitor y GenPC | Usan auxiliares de Windows x64 sin firma digital. El repositorio incluye su código C y los scripts de compilación. |

Los dos asistentes vienen en la carpeta `helpers` del ZIP. Ábrelos desde el disco. Guarda en privado tus perfiles, direcciones y automatizaciones. [Privacidad y seguridad](SECURITY.md).

<details>
<summary><b>Comprobar el ZIP en PowerShell</b></summary>

En la carpeta de la descarga, ejecuta el siguiente comando y compara el resultado con la fila del ZIP en [SHA256SUMS.txt](dist/SHA256SUMS.txt).

```powershell
Get-FileHash -Algorithm SHA256 -Path .\GenSuite_AJAZZ_0.2.1.zip
```

Si el valor no coincide, descarta esa descarga. El ZIP también incluye las sumas individuales en `plugins/SHA256SUMS.txt`.

</details>

<details>
<summary><b>Actualizar desde una edición anterior</b></summary>

Los módulos públicos usan identificadores `io.gendeck`. Pueden convivir con una edición personalizada que use otros identificadores. Conserva tus ajustes en privado y prueba las acciones nuevas antes de retirar las anteriores.

Si ya usabas **GenDock 0.2.0**, vuelve a añadir las teclas de descanso, enchufe, multimedia, luces y n8n. Genera el YAML actualizado, sustituye la automatización anterior y pega su nueva dirección en todas las teclas de Home Assistant. El flujo de n8n utiliza su propia URL.

</details>

<details>
<summary><b>La tecla no responde</b></summary>

- Confirma que utilizas Stream Dock de AJAZZ para tu modelo. Cierra la aplicación por completo y vuelve a abrirla. La compatibilidad con el software de Elgato está sin verificar.
- Si Windows no asocia el instalador y ya existe `%APPDATA%\HotSpot\StreamDock\plugins`, cierra Stream Dock. Abre una copia del instalador como ZIP y extrae su carpeta allí. Debe quedar un solo nivel entre `plugins` y `manifest.json`.
- **AJUSTAR** en GenServer indica que falta el alias. **SSH** invita a comprobar el acceso por clave y la huella. [Diagnóstico de GenServer](docs/GenServer.md).
- **LIMITE** en GenMarkets implica una pausa de cinco minutos. El reloj sigue funcionando. [Fuente y estados](docs/GenMarkets.md).
- Si Windows bloquea un auxiliar, conserva las protecciones del sistema. Revisa su origen y la [compilación desde fuentes](docs/Desarrollo.md).

</details>

## Desarrollo

[Fuentes de los siete plugins](plugins) · [Componentes comunes](shared) · [Pruebas](tests) · [Cómo compilar y empaquetar](docs/Desarrollo.md) · [Avisos de terceros](NOTICE.md)

Para comunicar un fallo, indica el modelo, la versión de Stream Dock, el plugin, el gesto y qué apareció en pantalla. Usa datos de ejemplo y evita adjuntar perfiles completos.

Proyecto independiente de la comunidad, sin afiliación con AJAZZ, Elgato ni los proveedores de servicios.

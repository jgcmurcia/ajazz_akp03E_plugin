# Las cinco utilidades de escritorio

[Volver a Gen Suite](../README.md) · [Descargar todas](../dist/GenSuite_AJAZZ_0.2.1.zip?raw=true)

![Aspecto de cinco teclas](../assets/keys.png)

## GenAudio

Usa **Salidas · alternar** para ver tres filas. ALT es la salida de altavoces, AUR tus auriculares y AUX un tercer dispositivo. El fondo resalta la salida predeterminada de Windows. Las barras indican la señal de cada dispositivo y el número muestra el volumen. Las aplicaciones con una salida asignada pueden reproducir por otro dispositivo.

1. Abre los ajustes de la tecla y elige tres destinos distintos. La detección automática se basa en los nombres. Si hay varios candidatos, asigna las salidas manualmente.
2. Guarda y pulsa para avanzar a la siguiente salida disponible. También hay tres acciones de selección directa.
3. Coloca **Volumen y silencio** en una ruleta. Gira para ajustar la salida predeterminada y pulsa para alternar el silencio.
4. Si usas auriculares sensibles como AUX, comprueba el volumen antes de ponértelos. El tope ajustable de AUX solo actúa en el momento del cambio. Cero lo desactiva. La opción de comunicaciones controla si la salida predeterminada de llamadas cambia también. El plugin usa solo dispositivos de reproducción.

## GenMonitor

Una tecla muestra CPU, RAM y GPU. La barra blanca indica un pico reciente cuando supera la lectura actual. Los colores cambian al 80 % y al 95 %. Un uso alto puede ser normal durante un juego.

- Primer toque · RAM y VRAM usadas, más la temperatura de GPU si la facilita el controlador. Si existe una lectura reciente de CPU en la memoria compartida de HWiNFO en °C, sustituye a la RAM de esta vista.
- Segundo toque · Tráfico de red en Mb/s o kb/s de la interfaz más activa por sentido y espacio libre de la unidad de Windows en GiB.
- Tercer toque · Regreso al inicio. El retorno automático tras 8 s se configura en el editor. Mantén un segundo y suelta para fijar o liberar la vista.

Se elige inicialmente la GPU con más memoria dedicada. Puedes cambiarla en el editor, donde también aparecen lecturas de capacidad y ventilación cuando están disponibles. El sondeo se detiene al ocultar la última tecla.

## GenHub

Introduce la dirección de inicio de tu panel y pulsa **Guardar**. Con una sola dirección, un toque abre el panel en el navegador. Para añadir servicios escribe sus enlaces o importa hasta 64 tarjetas de Heimdall.

1. Abre Heimdall en el navegador, muestra todas las tarjetas, selecciona el contenido de la página y cópialo.
2. Pega en **Importar de Heimdall**. Si faltan tarjetas, guarda la página como HTML y usa **Elegir HTML**. También puedes abrir `helpers/GenHub.html` del ZIP, cargar el HTML, copiar la lista resultante y pegarla en AJAZZ mediante **Añadir texto**.
3. Revisa las URL, el orden y las estrellas. Guarda la lista. La importación es puntual y omite enlaces repetidos. Guarda de forma privada el HTML original o elimínalo tras usarlo.

Con varios destinos toca para avanzar. Mantén 0,65 s y suelta al ver ABRIR. El selector vuelve al inicio a los 12 s si activas esa opción. Puedes girar una ruleta vinculada y pulsarla para abrir o usar la tecla **Acceso doble** para dos enlaces fijos. El segundo destino aparece en la franja inferior.

Acepta direcciones HTTP y HTTPS sin credenciales ni consultas. Evita enlaces de acciones o URLs con identificadores de sesión. El plugin no almacena cookies ni comprueba en segundo plano si el servicio está activo.

## GenPC

Arrastra solo los pares que quieras. La acción se ejecuta al soltar. Una pulsación de al menos 0,7 s elige la segunda columna de acciones, salvo la suspensión, que requiere 1,5 s y la indicación de armado. A los diez segundos se cancela el gesto.

| Tecla | Toque | Mantener y soltar |
|---|---|---|
| 01 | Escritorio | Vista de tareas |
| 02 | Explorador | Descargas |
| 03 | Recorte | Captura de pantalla |
| 04 | Administrador de tareas | Ajustes |
| 05 | Historial del portapapeles | Calculadora |
| 06 | Bloquear | Suspender · 1,5 s |
| 07 | Sonido | Mezclador |
| 08 | Proyectar | Bluetooth |
| 09 | Reabrir pestaña | Nueva pestaña |
| 10 | Diseños de ventana | Transmitir |
| 11 | Buscar | Ejecutar |
| 12 | Emojis | Dictado |

Las ruletas permiten cambiar entre pestañas, ajustar el zoom y recorrer escritorios virtuales. Algunas acciones dependen de la versión de Windows, la configuración de energía o la aplicación en primer plano.

## GenDock

Abre `helpers/GenDock.html` del ZIP en el navegador. Introduce el origen local de Home Assistant y únicamente las entidades que te interese controlar. Genera el YAML y crea una automatización vacía en Home Assistant con ese contenido. El configurador produce un identificador aleatorio nuevo. Conserva la dirección resultante en privado y úsala en cada tecla de Home Assistant. Prueba primero **Prueba de conexión** y comprueba la campana de avisos.

Las acciones incluyen modo de descanso, un enchufe, retorno de robot, pausa de un reproductor, aviso de SAI y brillo de luces. La tecla **Ejecutar flujo · n8n** necesita su propio webhook local de producción de n8n mediante POST. El flujo debe existir de antemano y responder al disparador. ENVÍO indica que se intentó enviar la orden, sin verificar la ejecución. El origen admite direcciones privadas, localhost o nombres .local. Usa HTTPS de confianza cuando esté disponible.

No compartas el YAML generado ni perfiles configurados. Al sustituir un identificador anterior actualiza también las teclas y retira la automatización que ya no uses.

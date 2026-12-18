# Desarrollo y verificación

[Inicio](../README.md) · [Seguridad](../SECURITY.md)

La suite funciona como siete plugins independientes. Cada proyecto está en `plugins/Gen…` y contiene una carpeta `io.gendeck.…sdPlugin`. El instalador es un ZIP con esa carpeta como única raíz. Los módulos de Node incluyen su propia copia de ws. GenServer y GenMarkets comparten renderizador, transporte y editor desde `shared`.

## Preparación

Para reconstruir en Linux x86-64 se usaron Node 24, Python 3, GCC 14, GNU binutils 2.44 con destino i386pep y libLLVM 19 con `libLLVM.so.19.1`. El destino de ejecución de los plugins de Node es el motor Node 20 de Stream Dock. Instala DejaVu Sans, Python con Pillow y lxml, y el módulo de Canvas para las pruebas de renderizado.

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install Pillow lxml
npm install --no-save --package-lock=false @napi-rs/canvas@0.1.100
bash tools/check.sh
python3 tools/package.py
(cd dist && sha256sum --check SHA256SUMS.txt)
```

El script de pruebas prepara las dependencias locales con `python3 tools/prepare.py --native`. Este paso compila tres auxiliares para Windows y genera los dos asistentes. La compilación utiliza la convención de llamadas x64 de Microsoft, el emisor COFF de LLVM y bibliotecas de importación temporales. Los instaladores se crean en `dist`. No empaquetes una carpeta de plugins de tu perfil de Windows.

Para regenerar los elementos gráficos antes de probar, ejecuta los siguientes comandos desde la raíz.

```bash
node tools/font.cjs
node tools/new.cjs
node plugins/GenDock/catalog.cjs
node plugins/GenAudio/art.cjs
node plugins/GenAudio/icons.cjs
node tools/gallery.cjs
```

## Qué cubren las pruebas

- Simulaciones de las interfaces de sonido, energía, ventanas y sensores de Windows con el mismo código C de los auxiliares.
- Intercambio con un servidor WebSocket local, gestos, repetición, reactivación y cierre.
- Selección de GPU, ausencia de sensores, audio por salida y detección de asignaciones ambiguas.
- Importación de un HTML de ejemplo en un modelo de DOM, filtrado de enlaces, guardado de favoritos y generador local de automatizaciones.
- Lecturas de Scrutiny, NUT y Docker simuladas, validación de alias SSH y errores del proveedor de mercado.
- Calendario de sesiones, cotizaciones de ejemplo y caducidad de datos.

## Prueba opcional de OpenSSH

En Linux con OpenSSH Server instalado y una cuenta normal, ejecuta `bash tests/ssh.sh`. Utiliza claves temporales, una configuración de cliente independiente y un proceso de servidor conectado a la entrada y salida estándar. No abre un puerto de escucha. Comprueba el transporte, la huella, la recepción de métricas reales de Linux y las seis vistas de GenServer. Requiere que el sistema permita ejecutar `/usr/sbin/sshd -i` sin privilegios.

Las pruebas no acceden a servidores privados y no suspenden ni bloquean el PC. No sustituyen la comprobación en un dispositivo físico. Para hacer una prueba manual empieza por GenMonitor o la vista NYSE de GenMarkets. Verifica los gestos en tu versión de AJAZZ antes de confiar en las teclas del sistema.

# GenMarkets · Cotizaciones y sesión de Nueva York

[Volver a Gen Suite](../README.md) · [Descargar plugin](../dist/io.gendeck.genmarkets.sdPlugin?raw=true)

![Así se dibujan las minigráficas y el reloj con datos de ejemplo](../assets/telemetry.png)

## Primer uso

Arrastra **Mercados · lista y reloj** a la pantalla de una tecla. La primera vez verás únicamente el reloj NYSE. Para consultar precios, marca los instrumentos que te interesen, elige la vista inicial y pulsa **Guardar**. Si mantienes NYSE como inicio, toca la tecla para pasar a la primera cotización. Con un toque pasas al siguiente. Mantén 0,8 s y suelta para pausar o reanudar la rotación. Un asterisco indica que la vista está fija.

La rotación automática es opcional, cada 10, 20 o 30 s. La frecuencia de actualización de los precios es independiente y se elige entre 1, 2, 5 y 10 minutos. Las teclas visibles comparten la caché por símbolo. De forma predeterminada se actualiza cada dos minutos. Las peticiones se espacian y una respuesta HTTP 429 activa una pausa de cinco minutos.

| Etiqueta | Instrumento de referencia | Símbolo |
|---|---|---|
| ORO FUT / PLATA FUT | Futuros de oro y plata, distintos del metal al contado o un ETF | `GC=F` · `SI=F` |
| BTC / BNB / HBAR | Cotización en dólares | `BTC-USD` · `BNB-USD` · `HBAR-USD` |
| EUR/USD | Dólares por euro | `EURUSD=X` |
| NASDAQ / S&P 500 | Nasdaq Composite y S&P 500 en puntos | `^IXIC` · `^GSPC` |
| NYSE | Tiempo hasta la apertura o cierre de la sesión ordinaria, en horas y minutos | Local |

## Cómo leer una tecla

El precio procede de `regularMarketPrice`. El porcentaje se calcula respecto a `previousClose` o, en su defecto, `chartPreviousClose` del rango diario. En cripto la referencia puede diferir de una ventana móvil de 24 horas. El gráfico usa los cierres disponibles de barras de cinco minutos del último día y añade el precio más reciente. Su escala es propia de cada instrumento.

Abajo se muestra la hora UTC del dato. Tras 30 minutos, se muestra en ámbar la antigüedad en minutos o días. Una lectura de más de siete días se rechaza. Si falla la red o el proveedor limita el acceso, la tecla muestra el error. CARGA significa que aún no hay respuesta.

**Fuente y límites.** Se usa el servicio de gráficos de [Yahoo Finance](https://finance.yahoo.com/) mediante el endpoint no oficial `query1.finance.yahoo.com/v8/finance/chart`. Se envía el símbolo visible. Puede haber retrasos, bloqueos regionales, cambios de formato e interrupciones. Consulta las condiciones del proveedor para tu uso. Es una herramienta informativa sin conexión al bróker ni ejecución de órdenes.

## Calendario local

El reloj aplica la zona `America/New_York`, fines de semana, festivos y cierres anticipados publicados para 2026–2028 en el [calendario oficial de NYSE](https://www.nyse.com/trade/hours-calendars). La sesión ordinaria empieza a las 09:30 y termina a las 16:00 de Nueva York, o a las 13:00 los días de cierre anticipado. La fecha inferior es la del evento en Nueva York. No cubre sesiones extendidas ni suspensiones extraordinarias. Fuera de la tabla indica CALENDARIO. Para ampliarla, actualiza [calendar.js](../plugins/GenMarkets/io.gendeck.genmarkets.sdPlugin/plugin/calendar.js) y sus pruebas.

Si marcas solo NYSE, el reloj no realiza peticiones de cotización.

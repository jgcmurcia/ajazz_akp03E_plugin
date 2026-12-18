# GenServer · Linux en una tecla

[Volver a Gen Suite](../README.md) · [Descargar plugin](../dist/io.gendeck.genserver.sdPlugin?raw=true)

![Vistas del servidor y los mercados](../assets/telemetry.png)

La tecla consulta un equipo Linux desde Windows mediante OpenSSH. El plugin usa el alias que indiques, envía el [lector de Python](../plugins/GenServer/io.gendeck.genserver.sdPlugin/plugin/collect.py) por la entrada estándar de `python3 -I -` y recibe un JSON de métricas. No instala un agente ni abre un puerto de escucha. No ejecuta operaciones de escritura sobre contenedores, discos o SAI.

## Conexión

1. Usa una cuenta normal del servidor que tenga acceso por clave SSH. Revisa el lector antes de conectar. El acceso a una cuenta con shell implica capacidad de ejecutar comandos con sus permisos.
2. Define un alias en `%USERPROFILE%\.ssh\config`. Sustituye el dominio de ejemplo y el usuario.

```sshconfig
Host mi-servidor
    HostName servidor.example
    User lector
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
```

3. Desde PowerShell, ejecuta `ssh mi-servidor python3 --version`. Verifica la huella del servidor por un canal de confianza antes de aceptarla. Si la clave tiene frase de paso, cárgala en el agente SSH. Comprueba después `ssh -o BatchMode=yes -o StrictHostKeyChecking=yes mi-servidor python3 --version`. El lector está pensado para Python 3.9 o posterior.
4. Arrastra **Servidor · seis vistas** a una tecla, escribe `mi-servidor` como alias y guarda. La frecuencia predeterminada es de 30 segundos. El plugin requiere el cliente nativo de Windows en `System32\OpenSSH`. El servidor debe disponer de `/proc` y permitir la ejecución del intérprete.
5. Con un toque avanzas y, a los diez segundos, vuelve la página inicial. Mantén 0,8 s y suelta para fijar o liberar. Una alerta nueva lleva a Salud cuando la vista está libre. Si está fija, conserva la vista y muestra la franja de alerta.

## Opciones en el servidor

Sin configuración adicional se consulta la raíz, las interfaces con dispositivo físico, Docker si está accesible y la primera batería NUT local si se detecta. Para personalizarlo crea `~/.config/gensuite/server.json` **en la cuenta Linux usada por SSH**. Ejemplo opcional de tres puntos de montaje y servicios locales:

```json
{
  "mounts": ["/", "/mnt/volumen-a", "/mnt/volumen-b"],
  "interface": "eth0",
  "docker": true,
  "ups": "ups",
  "scrutinyPort": 8080
}
```

Elimina las propiedades que no uses. Omite `interface` para agregar interfaces físicas. Con un puente, una VPN o un enlace agregado elige la interfaz concreta. Para desactivar NUT usa `"ups": ""`. No se admiten secretos en este archivo.

| Vista | Cómo interpretar la lectura |
|---|---|
| Servidor | CPU aproximada en una muestra de 0,65 s. RAM según MemAvailable. Temperatura máxima de los sensores de CPU hwmon reconocidos. |
| Docker | ACT cuenta las instancias en ejecución. OTR reúne los demás estados. ERR cuenta los estados unhealthy, restarting o dead y puede solaparse con las anteriores. |
| Libre GiB | Los tres primeros montajes en el orden configurado. La barra indica el porcentaje libre. Un directorio sin montar muestra un guion. |
| SAI | `upsc` en el servidor local. RED, BAT, BAJA u OFF indican el estado. BAT muestra el porcentaje de batería. Si NUT solo proporciona tensión, aparece en voltios (V). USO es la carga de salida. Ninguna de estas medidas indica por sí sola la salud de la batería. |
| Red | RX y TX en megabits por segundo. UP indica horas desde el arranque. |
| Salud | Número de miembros degradados en conjuntos Linux MD y estado de los dispositivos de Scrutiny a través de `http://127.0.0.1:puerto/api/summary`. Se omiten discos archivados o sin soporte SMART. Las muestras de más de 48 horas se consideran ausentes. |

Se avisa por degradación MD, estado SMART no nulo, fallo de Docker, SAI en batería o apagado, menos del 5 % libre, temperatura a partir de 90 °C o RAM a partir del 97 %. La cabecera indica el primer aviso y la última fila de Salud cuenta el total. Un guion indica falta de cobertura. Para la vigilancia continua conserva el sistema de alertas del servidor, que seguirá activo aunque cierres Stream Dock.

**Permisos.** Si el CLI de Docker ya es accesible para esa cuenta se ejecuta `docker ps -a`. No añadas usuarios al grupo docker solo para obtener estadísticas. No hay peticiones de sudo ni credenciales incrustadas. Para ARM, ZFS, RAID por hardware o sensores no compatibles algunas filas pueden quedar vacías.

**Errores.** SSH indica un problema de cliente, autenticación, huella o red. PYTHON señala que falló la ejecución remota, incluida una posible configuración JSON inválida. DATOS aparece si hay texto ajeno al JSON en la salida. TIEMPO indica una consulta de más de 14 s. El plugin reintenta automáticamente.

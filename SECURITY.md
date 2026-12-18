# Privacidad y confianza

La edición pública comienza sin direcciones de servidores personales, secretos, identificadores de entidades domésticas ni perfiles de usuario. Los identificadores `io.gendeck` son nuevos. Antes de compartir un perfil exportado revisa las direcciones, los nombres de dispositivos y las configuraciones que pueda contener.

- **GenServer** usa el cliente OpenSSH del sistema y su configuración. La clave y la comprobación de la huella se gestionan fuera de AJAZZ. El lector incluido ejecuta consultas con los permisos de la cuenta remota. Usa una cuenta dedicada de permisos mínimos. No expongas el socket de Docker ni otorgues privilegios adicionales para obtener una métrica. Consulta la [documentación de Docker sobre el grupo docker](https://docs.docker.com/engine/install/linux-postinstall/).
- **GenMarkets** consulta por HTTPS el símbolo activo en Yahoo Finance. No requiere claves de bróker. No introduzcas posiciones ni credenciales de inversión.
- **GenHub** solo admite enlaces web. Revisa cada fila al importar. La detección de parámetros no reconoce todos los secretos posibles en rutas. No publiques los HTML ni las listas reales.
- **GenDock** genera un webhook local aleatorio en el navegador. Quien tenga acceso a su URL y a la red puede invocarlo. Si se filtra, sustituye la automatización y cambia todas las URL de las teclas.
- **GenAudio, GenPC y GenMonitor** incluyen programas nativos sin firma digital. Los fuentes se encuentran en cada carpeta `engine`. Comprueba los hashes y el origen del paquete. Mantén activas las protecciones del sistema.

Para comunicar problemas, describe la versión, el gesto y el resultado esperado con valores de ejemplo. No publiques registros que contengan tokens, nombres de usuario, direcciones internas, claves SSH, perfiles ni URLs privadas. Si el repositorio ofrece avisos de seguridad privados, úsalos para vulnerabilidades.

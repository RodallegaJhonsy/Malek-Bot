# Reglas del proyecto Malek Bot

Bot de WhatsApp para grupos de amigos. Node.js (ESM) + Baileys 7. Corre en Termux (Android 11); se edita en el PC.

- Código, nombres y textos en español.
- Un comando = un archivo en `src/comandos/<categoria>/`. Parte siempre de `plantillas/comando.js`. No hay que registrarlo en ningún otro archivo: la carpeta es la categoría del menú.
- Los textos que se repiten o que el dueño querrá cambiar van en `configuracion/mensajes.json` y se leen con `frase('seccion.clave', { variables })`.
- Los comandos no reaccionan ni controlan permisos: eso lo hace `src/nucleo/manejador.js`. Para un error esperado usa `fallar('motivo')`.
- `src/nucleo/` es el motor; no lo cambies para agregar un comando.
- No uses dependencias que compilen código nativo (sharp, better-sqlite3, canvas): fallan en Termux. Para multimedia usa el `ffmpeg` de Termux.
- Nunca subas ni muestres `.env`, `sesion/` o `logs/`.
- Después de cada cambio ejecuta `npm run revisar`.

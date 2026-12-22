# Reglas del proyecto Malek Bot

Bot de WhatsApp para grupos de amigos. Node.js (ESM) + Baileys 7. Corre en Termux (Android 11); se edita en el PC.

- Código, nombres y textos en español.
- Un comando = un archivo en `src/comandos/<categoria>/`. Parte siempre de `plantillas/comando.js`. No hay que registrarlo en ningún otro archivo: la carpeta es la categoría del menú.
- Los textos que se repiten o que el dueño querrá cambiar van en `configuracion/mensajes.json` y se leen con `frase('seccion.clave', { variables })`.
- Toda respuesta de texto va en una tarjeta: `tarjeta('info', 'Título', texto)` o un mensaje con `tipo`, `titulo` y `texto` en `mensajes.json`.
- Los comandos no reaccionan ni controlan permisos: eso lo hace `src/nucleo/manejador.js`. Para un error esperado usa `fallar('motivo')`.
- Para fotos, videos y audios usa `src/utilidades/multimedia.js` (buscar y descargar) y `conversiones.js`. Los errores esperados van con `throw new Problema('seccion.clave')`.
- `src/nucleo/` es el motor; no lo cambies para agregar un comando.
- No uses dependencias que compilen código nativo (sharp, better-sqlite3, canvas): fallan en Termux. Para multimedia usa el `ffmpeg` de Termux.
- Los juegos usan `src/nucleo/juegos.js`: `sinRepetir` para elegir contenido, `rondaRapida` para preguntas con reloj y `abrirPartida` para las largas (tipo `grupo` si juegan todos, o `juego-autor` si es personal), con `rendir` para que funcione `!rendirse`. Para dos jugadores usa `src/nucleo/duelo.js`; para adivinar logos, `src/nucleo/logos.js`. El contenido va en `contenido/`, no en el código.
- Premios: al ganar un juego llama a `premiar(r, 'juego', { nivel })` o `premiarPodio(ctx, marcador, 'juego')` de `src/nucleo/progreso.js` y pon el texto que devuelven en `{premio}`, al final del mensaje de victoria. El valor del juego va en `configuracion/economia.json`; un juego que no esté allí no paga. `rondaRapida` ya lo hace si le pasas `nivel`.
- Para guardar datos usa `abrirAlmacen` (`src/utilidades/almacen.js`). Para la IA usa `preguntarIA` (`src/utilidades/ia.js`): pide siempre un esquema y revisa la respuesta antes de usarla.
- Nunca subas ni muestres `.env`, `sesion/`, `datos/` o `logs/`.
- Después de cada cambio ejecuta `npm run revisar`.

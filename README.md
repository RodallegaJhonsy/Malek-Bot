# Malek Bot

Bot de WhatsApp para grupos, hecho con [Baileys](https://baileys.wiki). Se edita en el PC y corre 24/7 en Termux.

## Qué hay en cada carpeta

```
configuracion/
  mensajes.json     todos los textos, reacciones y el diseño del menú
  ajustes.json      nombre, prefijo y comportamiento
  economia.json     monedas, XP, rangos y límites contra el farmeo
contenido/          preguntas, banderas, idiomas y palabras de los juegos
plantillas/
  comando.js        modelo para crear comandos
src/
  comandos/         cada carpeta es una categoría del menú
    general/        menu, ping, perfil, top, baltop
    admin/          info, kick, open, close, link, resetlink, promote, demote, delete, tagall, warn, mute, unmute, ban, unban, antilink, antispam, welcome, goodbye, setdesc
    juegos/         cancion, pokemon, dado moneda, bandera, trivia, idioma, palabra, rendirse, pixel, zoom, mapamundi, intruso, estimacion, conexiones, jeroglifico, ahorcado, anagrama, definicion, rapidez, sopa, asociacion, tictactoe, mayor, dados21, caminominado, candado, detecta, tormenta, intruso2, desaparecido, donde, marca, app, penales, stop, damas
    tools/          acortar, sticker toimg, ttp, tomp3, tts, comprimir, qr, leerqr, recordatorio, recordatorios, hecho, cancelar
    dueno/          reiniciar, estado, bot, bloquear, desbloquear, anuncio
  nucleo/           el motor: conexión, permisos, recarga (no hace falta tocarlo)
  utilidades/       terminal, textos y lectura de mensajes
herramientas/       crear y revisar comandos
bot.sh              control del bot en Termux
```

## Probarlo en el PC

```bash
winget install Gyan.FFmpeg    # para los stickers; después cierra y abre la terminal
npm install
npm run vincular    # la primera vez, después de llenar .env
npm start           # Ctrl+C para apagar
```

## Comandos de admin

Solo los usan los admins del grupo, incluido el dueño del bot: si no es admin de ese grupo, no puede. Casi todos necesitan que el bot también sea admin.

La persona se señala con @, respondiendo a su mensaje o con su número completo. `!kick`, `!warn`, `!mute` y `!ban` no se aplican a admins, al bot ni a su dueño.

| Comando | Qué hace |
|---|---|
| `!warn @persona motivo` | advertencia; con 3 sale del grupo. `!warn @persona quitar` las borra y `!warn lista` las muestra |
| `!mute @persona 2h` | el bot borra lo que escriba durante ese tiempo (`10m`, `2h`, `1d`; sin tiempo, 1 hora). `!unmute` lo termina |
| `!ban @persona` | la saca y, si vuelve a entrar, la saca otra vez. También acepta un número que no está en el grupo |
| `!unban` | muestra los vetados; `!unban 1` perdona al primero |
| `!antilink on` / `grupos` / `off` | borra todos los enlaces, o solo las invitaciones, y pone una advertencia |
| `!antispam on` / `off` | 8 mensajes en 8 segundos, o 5 iguales en 30: 5 minutos en silencio |
| `!welcome` / `!goodbye` | `on`, `off`, `normal` o un texto propio con `{persona}`, `{grupo}` y `{total}` |
| `!setdesc texto` | cambia la descripción; `quitar` la borra |

Cada grupo tiene sus propias reglas, en `datos/moderacion.json`. Los límites del antispam y las 3 advertencias están al comienzo de `src/nucleo/moderacion.js`.

## Juegos

| Comando | Cómo se juega |
|---|---|
| `!dado` / `!moneda` | sticker animado con el resultado |
| `!bandera` / `!idioma` | se responde al mensaje; 10 segundos si es fácil y 15 si es difícil |
| `!trivia` | se escribe A, B, C o D; un intento por persona |
| `!palabra` | palabra de 5 letras en 6 intentos, entre todos. `!rendirse` la termina |
| `!pixel` | imagen pixelada que se aclara cada 10 segundos; se responde a la imagen |
| `!zoom` | imagen muy de cerca que se aleja cada 12 segundos; se responde a la imagen |
| `!mapamundi` | ¿qué pin marca el lugar? Se escribe la letra; un intento por persona |
| `!intruso` | cuál de las cuatro no pertenece. Se escribe la letra; un intento por persona |
| `!estimacion` | se escribe un número ("1.500", "3 millones"); a los 30 segundos gana el más cercano |
| `!conexiones` | qué tienen en común las cuatro palabras; a los 20 segundos sale una pista |
| `!jeroglifico` | refranes, películas y más con emojis; a los 20 segundos sale una pista |
| `!ahorcado` | se escribe una letra o la palabra completa; 6 fallos entre todos |
| `!anagrama` | ordenar las letras; vale cualquier palabra de 5 letras que exista con esas letras |
| `!definicion` | adivinar la palabra por su significado |
| `!rapidez` | 5 preguntas de 10 segundos; gana quien sume más |
| `!sopa` | 6 palabras de un tema en 4 minutos |
| `!asociacion` | cadena de palabras relacionadas. `duda` hace que Gemini revise la última (3 por partida) |
| `!tictactoe` | contra el bot (`facil`, normal o `dificil`) o contra alguien: `!tictactoe @amigo`. Se juega con números |
| `!mayor` | racha personal; guarda el récord del grupo |
| `!dados21` | mano personal contra el bot: `otro` o `planto` |
| `!caminominado` | 6 filas con trampas y 4 vidas entre todos |
| `!candado` | clave de 4 números sin repetir, en 7 intentos |
| `!detecta` | diferencias entre dos cuadros de dibujos; se escribe la casilla (`B3`) |
| `!tormenta` | 10 desafíos en 75 segundos, entre todos. `paso` salta uno |
| `!intruso2` | el emoji diferente entre 64; se escribe fila y columna (`3 5`) |
| `!desaparecido` | memorizar emojis; el bot los oculta y pregunta cuál falta |
| `!donde` | foto real de un lugar, con opciones (`facil`) o escribiendo (`dificil`). Necesita internet |
| `!marca`, `!app` | adivinar el logo pixelado, que se aclara cada 8 segundos. Necesita internet |
| `!cancion` | suena una nota de voz con un pedazo de la canción (Deezer) y gana quien diga el nombre. Fácil: 30 s de audio y pistas del artista y la primera letra. Difícil: solo 10 s. Las canciones están en `contenido/canciones.json` |
| `!pokemon` | ¿Quién es ese Pokémon? Silueta en negro con pistas de tipo y letras. `!pokemon facil` (1.ª generación), `!pokemon dificil` (todas) o `!pokemon 1` a `9` para una generación |
| `!penales` | tanda de 5 tiros contra el bot; zonas del 1 al 6 |
| `!stop` | 5 categorías con una letra, en un solo mensaje. Gemini revisa las respuestas (4 por partida) |
| `!damas` | contra el bot (`facil`, normal, `dificil`) o `!damas @amigo`. `grande` usa tablero de 8×8 |

**Damas:** las fichas avanzan una casilla en diagonal y comen saltando. Comer no es obligatorio, pero si la misma ficha puede seguir, sigue. Al llegar al otro lado es reina y va en las cuatro direcciones. Pierde quien se quede sin fichas o sin jugadas.

Casi ninguno de estos necesita que se responda al mensaje responder al mensaje: basta con escribir en el chat. `!rendirse` termina las partidas largas. Caben a la vez una pregunta con reloj, una partida de grupo (ahorcado, sopa, asociación, camino, candado, detecta o stop), una de tres en raya, una de damas y las personales de cada quien.

`!bandera facil` o `!bandera dificil` elige el nivel; también sirve con `!idioma`, `!trivia`, `!pixel`, `!zoom`, `!mapamundi`, `!intruso`, `!anagrama`, `!detecta`, `!desaparecido`, `!donde`, `!tictactoe` y `!damas`.

**No se repiten:** cada grupo tiene su propia baraja por juego, y nada vuelve a salir hasta que se acabe toda. Se guarda en `datos/juegos.json`.

**Agregar contenido:** edita los archivos de `contenido/` y ejecuta `npm run revisar`. En `trivia.json`, cada línea es una pregunta con su respuesta correcta y tres incorrectas. En `conexiones.json`, `claves` son las palabras que cuentan como acierto, y hacen falta al menos 5 `palabras`. `definiciones.json` alimenta `!definicion`, `!ahorcado` y `!anagrama`. `parecidos.json` son las parejas de `!intruso2`. `fotos.json` y `logos.json` guardan nombres de archivo de Wikimedia Commons; en los logos, `ver` es la parte que se muestra (ancho y alto, de 0 a 1), para tapar el nombre. En `categorias.json` (para `!intruso`, `!sopa` y `!ahorcado`), las categorías de la misma `familia` se mezclan en el nivel difícil. La lista de palabras válidas viene de [an-array-of-spanish-words](https://www.npmjs.com/package/an-array-of-spanish-words) (licencia MIT, Zeke Sikelianos). Las secretas son las más usadas en español, según wordfreq. Las licencias de los dibujos, el mapa y las ciudades están en `contenido/licencias.txt`. Las frases largas de los idiomas son de la Declaración Universal de los Derechos Humanos.

## Monedas, XP y rangos

Cada grupo lleva su propia cuenta (`datos/progreso.json`). Todos los números se cambian en `configuracion/economia.json`, sin reiniciar.

| Se gana | Cómo |
|---|---|
| 🪙 Monedas + ✨ XP | ganando juegos. Las preguntas rápidas dan 8–15, los juegos largos 20–30; el nivel difícil da 50 % más. En `!sopa`, `!rapidez`, `!detecta`, `!tormenta` y `!asociacion` cobra el podio: 1.° completo, 2.° 60 %, 3.° 35 % |
| ✨ XP | hablando en el grupo (2–4 por mensaje) y usando comandos (2 por comando) |
| 🎖️ Rango | por victorias que pagaron, en japonés y al estilo de *Tensei Shitara Slime Datta Ken*: Suraimu, Goburin (3), Hobugoburin (8), Ōga (15), Kijin (25), Tenpesuto Urufu (40), Majin (60), Akuma (85), Jōi Akuma (115), Āku Dēmon (150), Dēmon Rōdo (200), Maō (260), Okutaguramu (330), Shinnaru Maō (420), Bōfūryū (520), Ryūshu (650), Seiōryū (800). El dueño tiene uno propio: 🌟 Sōzōshin (創造神), que se cambia en `rangoDelDueno` |

**Contra el farmeo:**
- 20 victorias pagadas por persona al día; desde la 11 pagan la mitad.
- Contra la misma persona (`!tictactoe`, `!damas`) solo pagan 3 victorias al día.
- Grupos con menos de 3 personas (sin contar el bot) no dan nada.
- `!rapidez`, `!asociacion` y `!estimacion` necesitan al menos 2 jugadores para pagar.
- `!dados21` solo paga si te plantas; rendirte o dejar pasar el tiempo no cuenta. `!mayor` paga desde 3 aciertos. `!dado` y `!moneda` no pagan.
- Chat: un mensaje con XP por minuto, de 2 palabras y 8 letras o más, sin repetir el anterior, máximo 120 XP al día.
- Comandos: uno con XP cada 30 s, máximo 40 XP al día.

`!perfil` muestra una tarjeta con la foto, nivel, monedas, victorias y puesto. El teléfono sale con la mitad oculta (`+57 300 ••• ••12`); para mostrarlo completo pon `"telefonoCompletoEnPerfil": true` en `ajustes.json`. Si WhatsApp esconde el número de alguien, el bot tampoco lo sabe.

## Comandos del dueño

| Comando | Hace |
|---|---|
| `!estado` | memoria, batería, tiempo encendido, consultas de IA y grupos |
| `!bot off` / `!bot on` | apaga o enciende el bot en ese grupo, sin sacarlo. Apagado no responde, no modera ni saluda |
| `!bloquear @persona` o `!bloquear 57300...` | esa persona no puede usar el bot en ningún grupo |
| `!desbloquear` | sin nada muestra la lista; con `@persona`, número o puesto (`!desbloquear 1`) la quita |
| `!anuncio texto` | lo envía a todos los grupos encendidos, uno cada 2–4 s, y avisa al terminar |

La batería en Termux se lee con `termux-battery-status`: instala `pkg install termux-api` y la app **Termux:API** (de F-Droid, la misma tienda de Termux).

## Stickers

`!sticker` junto a una foto o un video, o respondiendo a uno. `!sticker recortar` llena todo el cuadro. De los videos usa los primeros 6 segundos.

El nombre que sale al tocar el sticker está en `mensajes.json`: `sticker.paquete` y `sticker.autor`.

## Recordatorios

Se escriben como se le dirían a un amigo, y Gemini entiende la fecha:

- `!recordatorio el 25 tengo parcial, recuérdame cada 24 horas`
- `!recordatorio cada lunes a las 7 pm sacar la basura`
- `!recordatorio 20m apagar el arroz` (esta forma corta no usa la IA)

`!recordatorios` muestra los tuyos y `!cancelar 3` borra uno. Se guardan en `datos/`, así que sobreviven a los reinicios.

- `!recordatorio recuérdanos a @Ana y a @Luis entregar el trabajo el 22, cada día`: menciona a todos. Con "recuérdale a @Ana" avisa solo a Ana.

Cuando alguien termina, responde al aviso con "ya", "listo" o "ya la hice" (o usa `!hecho`). A esa persona no se le recuerda más; cuando terminan todos, se acaba solo. Los que se repiten sin fecha final vuelven en la próxima.

**Clave de Gemini.** Se saca en https://aistudio.google.com/apikey. En Termux: `bash bot.sh ia`. En el PC: `GEMINI_API_KEY=` en `.env`. Nunca la pongas en otro archivo ni en un chat.

El texto de cada recordatorio se envía a Google. `consultasIaPorDia` limita cuántas consultas hace todo el bot al día y `modeloIA` elige el modelo.

## Otras herramientas

| Comando | Qué hace |
|---|---|
| `!toimg` | sticker a foto (de los animados, la primera imagen) |
| `!ttp texto` | texto a sticker, sin emojis |
| `!tomp3` | video o audio a mp3, hasta 10 minutos |
| `!tts texto` | texto a nota de voz. Para otro idioma: `!tts en: hello` |
| `!comprimir` | baja el peso de fotos, videos, audios, PDF, Word, PowerPoint y Excel. Lo demás lo mete en un ZIP |
| `!comprimir fuerte` | pesa menos, con menos calidad |
| `!qr texto` | crea un código QR |
| `!leerqr` | lee los QR y códigos de barras de una foto |
| `!acortar enlace` | acorta un enlace largo con is.gd (o el del mensaje que respondes). `!acortar enlace minombre` le pone tu nombre: de 5 a 30 letras, números o _ |

`!comprimir` acepta archivos de hasta 100 MB. Trabaja uno a la vez y aparte de los stickers, para no frenar el bot.

`!tts` usa la voz del traductor de Google, así que el texto se envía a Google y necesita internet. No es un servicio oficial para bots: puede dejar de funcionar.

La letra de `!ttp` es Lilita One, con licencia libre (`recursos/LilitaOne-licencia.txt`). Para usar otra, cambia el archivo y el nombre en `src/comandos/tools/ttp.js`.

## Tarjetas

Las respuestas salen en tarjetas. El marco está una sola vez en `tarjetas.diseno`, dentro de `mensajes.json`: si lo cambias, cambian todas. Un mensaje se escribe así:

```json
"ping": { "tipo": "info", "titulo": "Pong", "texto": ["línea 1", "línea 2"] }
```

Tipos: `info`, `exito`, `error`, `permiso`, `aviso`. Para crear otro, agrégalo en `tarjetas.tipos`.

## Cómo leer la terminal

| Señal | Significado |
|---|---|
| 👑 / ⭐ | dueño del bot / admin del grupo |
| `·1234` | últimas cifras del número |
| ↪ | a qué mensaje responde |
| ✔ ✖ | el comando funcionó / falló, con el tiempo y la respuesta |
| ⊘ ✍ ? 🐢 | sin permiso / faltaron datos / no existe / va muy rápido |
| ➕ ➖ ⬆️ ⬇️ | entró, salió, subió o bajó de admin |

Cada hora sale un resumen si hubo mensajes.

## Crear un comando

```bash
npm run nuevo juegos dado     # crea src/comandos/juegos/dado.js
npm run revisar               # busca errores sin conectarse a WhatsApp
```

Edita el archivo creado y ya: aparece solo en el menú. Si la carpeta no existe, se crea como categoría nueva.
En `categorias`, dentro de `mensajes.json`, están el título, el emoji y el orden de cada categoría. Una carpeta que no esté allí también sale, al final del menú.

El diseño del menú está en `menu`, en el mismo archivo. Además de las variables normales:

- `{bot:titulo}` y `{bot:negrita}` escriben en letra gruesa decorativa. Sirve con cualquier variable.
- `{leermas}` esconde el resto detrás de "Leer más". Bórralo si quieres el menú abierto.

## Llevar los cambios del PC al teléfono

1. En el PC: guarda, haz commit y push.
2. En Termux: `bash bot.sh actualizar`

Los comandos y textos entran sin apagar el bot. Si cambió el motor, el bot lo prueba y se reinicia solo; si tiene un error, sigue con la versión anterior.

## Ajustes

| Clave | Valores |
|---|---|
| `otrosPrefijos` | otras formas de pedir comandos. Solo responden si el comando existe |
| `zonaHoraria` | para los recordatorios y la terminal |
| `soloEnGrupos` | `true`: en privado solo le responde al dueño |
| `reaccionar` | `false` apaga todas las reacciones |
| `segundosEntreComandos` | pausa por persona |
| `segundosMaximosPorComando` | pasado ese tiempo cuenta como error |
| `mostrarEnTerminal` | `grupos`, `todos` (incluye privados) o `comandos` |
| `telefonoCompletoEnPerfil` | `true` muestra el número completo en `!perfil` (por defecto `false`) |

## Instalación en Termux

Usa Termux de F-Droid o GitHub. Clona en la carpeta de Termux, no en `/sdcard`.

```bash
pkg update && pkg install -y git nodejs-lts ffmpeg
cd ~ && git clone https://github.com/RodallegaJhonsy/Malek-Bot.git
cd Malek-Bot
bash bot.sh instalar
bash bot.sh vincular
bash bot.sh ver
```

`bash bot.sh` sin nada más muestra todas las opciones.

## Para que aguante 24/7 (Android 11)

1. Ajustes > Aplicaciones > Termux > Batería: quita la optimización o elige **Sin restricciones**.
2. Para que encienda con el teléfono: instala Termux:Boot (de la misma tienda que Termux), ábrela una vez y ejecuta `bash bot.sh autoarranque`.
3. Deja el teléfono conectado a la corriente y a una red estable.

## Importante

- `.env`, `sesion/` y `datos/` nunca se suben a GitHub. Quien tenga `sesion/` puede entrar a ese WhatsApp.
- `logs/` guarda en el teléfono los mensajes que ves en la terminal (hasta unos 10 MB). Avísales a tus amigos. Con `"mostrarEnTerminal": "comandos"` solo se guardan los comandos.
- Baileys no es oficial y WhatsApp puede bloquear números que lo usen. Usa un número secundario.

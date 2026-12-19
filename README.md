# Malek Bot

Bot de WhatsApp para grupos, hecho con [Baileys](https://baileys.wiki). Se edita en el PC y corre 24/7 en Termux.

## Qué hay en cada carpeta

```
configuracion/
  mensajes.json     todos los textos, reacciones y el diseño del menú
  ajustes.json      nombre, prefijo y comportamiento
plantillas/
  comando.js        modelo para crear comandos
src/
  comandos/         cada carpeta es una categoría del menú
    general/        menu, ping
    admin/          info, kick, open, close, link, resetlink, promote, demote, delete, tagall
    tools/          sticker, toimg, ttp, tomp3, tts, comprimir, qr, leerqr, recordatorio, recordatorios, cancelar
    dueno/          reiniciar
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

La persona se señala con @, respondiendo a su mensaje o con su número completo. `!kick` no saca a admins, al bot ni a su dueño.

## Stickers

`!sticker` junto a una foto o un video, o respondiendo a uno. `!sticker recortar` llena todo el cuadro. De los videos usa los primeros 6 segundos.

El nombre que sale al tocar el sticker está en `mensajes.json`: `sticker.paquete` y `sticker.autor`.

## Recordatorios

Se escriben como se le dirían a un amigo, y Gemini entiende la fecha:

- `!recordatorio el 25 tengo parcial, recuérdame cada 24 horas`
- `!recordatorio cada lunes a las 7 pm sacar la basura`
- `!recordatorio 20m apagar el arroz` (esta forma corta no usa la IA)

`!recordatorios` muestra los tuyos y `!cancelar 3` borra uno. Se guardan en `datos/`, así que sobreviven a los reinicios.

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

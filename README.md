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
    dueno/          reiniciar
  nucleo/           el motor: conexión, permisos, recarga (no hace falta tocarlo)
  utilidades/       terminal, textos y lectura de mensajes
herramientas/       crear y revisar comandos
bot.sh              control del bot en Termux
```

## Crear un comando

```bash
npm run nuevo juegos dado     # crea src/comandos/juegos/dado.js
npm run revisar               # busca errores sin conectarse a WhatsApp
```

Edita el archivo creado y ya: aparece solo en el menú. Si la carpeta no existe, se crea como categoría nueva.
Para ponerle un título bonito a la categoría, agrégala en `categorias` dentro de `mensajes.json` (opcional).

## Llevar los cambios del PC al teléfono

1. En el PC: guarda, haz commit y push.
2. En Termux: `bash bot.sh actualizar`

Los comandos y textos entran sin apagar el bot. Si cambió el motor, se reinicia solo.

## Ajustes

| Clave | Valores |
|---|---|
| `soloEnGrupos` | `true`: en privado solo le responde al dueño |
| `reaccionar` | `false` apaga todas las reacciones |
| `segundosEntreComandos` | pausa por persona |
| `segundosMaximosPorComando` | pasado ese tiempo cuenta como error |
| `mostrarEnTerminal` | `grupos`, `todos` (incluye privados) o `comandos` |

## Instalación en Termux

Usa Termux de F-Droid o GitHub. Clona en la carpeta de Termux, no en `/sdcard`.

```bash
pkg update && pkg install -y git nodejs-lts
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

- `.env` y `sesion/` nunca se suben a GitHub. Quien tenga `sesion/` puede entrar a ese WhatsApp.
- `logs/` guarda en el teléfono los mensajes que ves en la terminal (hasta unos 10 MB). Avísales a tus amigos. Con `"mostrarEnTerminal": "comandos"` solo se guardan los comandos.
- Baileys no es oficial y WhatsApp puede bloquear números que lo usen. Usa un número secundario.

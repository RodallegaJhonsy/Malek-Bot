#!/usr/bin/env bash
# Control de Malek Bot. Uso: bash bot.sh <comando>
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
CARPETA=$PWD
PID_FILE=$CARPETA/bot.pid
LOG=$CARPETA/logs/bot.log
REQUIERE_ATENCION=78
mkdir -p logs

# El segundo chequeo evita confundirse si Android reutilizó el número de proceso tras un reinicio
encendido() {
  local pid
  pid=$(cat "$PID_FILE" 2>/dev/null) && [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null &&
    tr '\0' ' ' <"/proc/$pid/cmdline" 2>/dev/null | grep -q '_bucle'
}

iniciar() {
  if encendido; then echo "El bot ya está encendido."; return; fi
  [ -d node_modules ] || { echo "Falta instalar. Ejecuta: bash bot.sh instalar"; exit 1; }
  [ -f sesion/creds.json ] || { echo "Falta vincular. Ejecuta: bash bot.sh vincular"; exit 1; }
  command -v termux-wake-lock >/dev/null && termux-wake-lock
  nohup "$BASH" "$CARPETA/bot.sh" _bucle >>"$LOG" 2>&1 </dev/null &
  echo $! >"$PID_FILE"
  echo "Bot encendido. Mira qué hace con: bash bot.sh ver"
}

parar() {
  if ! encendido; then echo "El bot está apagado."; rm -f "$PID_FILE"; return; fi
  local pid; pid=$(cat "$PID_FILE")
  kill "$pid"
  for _ in $(seq 24); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
  if kill -0 "$pid" 2>/dev/null; then echo "El bot no terminó de apagarse (proceso $pid)."; exit 1; fi
  rm -f "$PID_FILE"
  command -v termux-wake-unlock >/dev/null && termux-wake-unlock
  echo "Bot apagado."
}

# Mantiene vivo el bot: si se cae, lo vuelve a encender esperando cada vez un poco más
bucle() {
  local hijo='' codigo inicio espera=3 fin=0
  trap 'fin=1; [ -n "$hijo" ] && kill "$hijo" 2>/dev/null' TERM INT
  while [ "$fin" = 0 ]; do
    inicio=$(date +%s)
    node src/index.js &
    hijo=$!
    wait "$hijo"; codigo=$?
    # Una señal interrumpe el primer wait: esperar a que el bot cierre bien
    if [ "$fin" = 1 ]; then wait "$hijo" 2>/dev/null; break; fi
    if [ "$codigo" = "$REQUIERE_ATENCION" ]; then echo "Detenido: revisa el error de arriba."; break; fi
    # 75: el bot pidió reiniciarse (comando !reiniciar o cambio en el motor)
    if [ "$codigo" = 75 ]; then sleep 1; continue; fi
    [ $(($(date +%s) - inicio)) -gt 120 ] && espera=3
    echo "El bot terminó (código $codigo). Reinicio en ${espera}s."
    sleep "$espera" & hijo=$!
    wait "$hijo"
    espera=$((espera * 2)); [ "$espera" -gt 120 ] && espera=120
  done
}

vincular() {
  if encendido; then echo "Apaga el bot primero: bash bot.sh parar"; exit 1; fi
  if [ ! -f .env ]; then
    local numero dueno
    read -rp "Número que usará el BOT, con código de país (ej. 573001234567): " numero
    read -rp "Tu número PERSONAL, el del dueño: " dueno
    numero=${numero//[^0-9]/}; dueno=${dueno//[^0-9]/}
    if [ ${#numero} -lt 10 ]; then echo "Ese número no parece válido."; exit 1; fi
    sed -e "s/^NUMERO_BOT=.*/NUMERO_BOT=$numero/" -e "s/^DUENOS=.*/DUENOS=$dueno/" .env.example >.env
    chmod 600 .env
  fi
  node src/index.js --vincular && iniciar
}

desvincular() {
  if encendido; then echo "Apaga el bot primero: bash bot.sh parar"; exit 1; fi
  read -rp "Esto borra la sesión guardada y tendrás que vincular de nuevo. ¿Seguro? (s/n): " r
  if [ "$r" = s ]; then rm -rf "$CARPETA/sesion"; echo "Sesión borrada."; fi
}

# Guarda la clave de Gemini en .env, que nunca se sube a GitHub. No se ve al escribirla.
ia() {
  local clave
  [ -f .env ] || { echo "Primero vincula el bot: bash bot.sh vincular"; exit 1; }
  read -rsp "Pega tu clave de Gemini y presiona Enter (no se verá): " clave; echo
  clave=$(printf '%s' "$clave" | tr -d '[:space:]')
  if ! [[ "$clave" =~ ^[A-Za-z0-9._-]{20,}$ ]]; then echo "Eso no parece una clave. No cambié nada."; exit 1; fi
  (umask 077; { grep -v '^GEMINI_API_KEY=' .env; printf 'GEMINI_API_KEY=%s\n' "$clave"; } >.env.nuevo)
  mv .env.nuevo .env
  echo "Clave guardada."
  if encendido; then parar && iniciar; fi
}

autoarranque() {
  mkdir -p ~/.termux/boot
  printf '#!%s\nexec "%s" "%s/bot.sh" iniciar\n' "$BASH" "$BASH" "$CARPETA" >~/.termux/boot/malek-bot
  chmod +x ~/.termux/boot/malek-bot
  echo "Listo. Necesitas la app Termux:Boot instalada y abierta al menos una vez."
}

ayuda() {
  local v=$'\e[32m' n=$'\e[0m'
  echo
  echo "${v}╭──────────────────────────────${n}"
  echo "${v}│${n} 🤖 Malek Bot"
  echo "${v}╰──────────────────────────────${n}"
  echo " ${v}iniciar${n}       encender"
  echo " ${v}parar${n}         apagar"
  echo " ${v}reiniciar${n}     apagar y encender"
  echo " ${v}ver${n}           mensajes en vivo"
  echo " ${v}estado${n}        ¿está encendido?"
  echo " ${v}actualizar${n}    traer cambios de GitHub"
  echo
  echo " ${v}instalar${n}      primera instalación"
  echo " ${v}vincular${n}      conectar WhatsApp"
  echo " ${v}ia${n}            poner la clave de Gemini"
  echo " ${v}desvincular${n}   borrar la sesión"
  echo " ${v}autoarranque${n}  encender con el teléfono"
  echo
  echo " Ejemplo: bash bot.sh ver"
}

# El bot aplica los cambios solo (y se reinicia si cambió el motor).
# Aquí solo se apaga cuando hay que instalar algo o cambió este mismo archivo.
actualizar() {
  local antes despues estaba=0
  antes=$(git rev-parse HEAD) || exit 1
  git fetch --quiet || exit 1
  despues=$(git rev-parse '@{u}') || exit 1
  if [ "$antes" = "$despues" ]; then echo "Ya tenías lo último."; return; fi
  if git diff --name-only "$antes" "$despues" | grep -qE '^(package-lock\.json|bot\.sh)$'; then
    encendido && estaba=1 && parar
    git merge --ff-only --quiet '@{u}' && npm ci --no-audit --no-fund || { echo "No se pudo actualizar."; exit 1; }
    if [ "$estaba" = 1 ]; then exec "$BASH" "$CARPETA/bot.sh" iniciar; fi
    echo "Actualizado."
  else
    git merge --ff-only --quiet '@{u}' || { echo "No se pudo actualizar."; exit 1; }
    echo "Cambios listos. El bot los toma solo en unos segundos."
  fi
}

case "$1" in
  instalar)
    if ! command -v ffmpeg >/dev/null && command -v pkg >/dev/null; then pkg install -y ffmpeg; fi
    npm ci --no-audit --no-fund ;;
  vincular) vincular ;;
  desvincular) desvincular ;;
  iniciar) iniciar ;;
  parar) parar ;;
  reiniciar) parar; iniciar ;;
  estado) if encendido; then echo "🟢 Encendido"; else echo "🔴 Apagado"; fi; tail -n 5 "$LOG" 2>/dev/null ;;
  ver|logs) touch "$LOG"; echo "Ctrl+C para salir; el bot sigue encendido."; tail -n 40 -F "$LOG" ;;
  actualizar) actualizar ;;
  ia) ia ;;
  autoarranque) autoarranque ;;
  _bucle) bucle ;;
  *) ayuda ;;
esac

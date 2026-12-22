import { setTimeout as esperar } from 'node:timers/promises'
import { ajustes, privado } from './ajustes.js'
import { abrirAlmacen } from './almacen.js'
import * as consola from './consola.js'
import { Problema } from './problema.js'

let uso

// Cuida tu cuenta: un grupo entusiasmado no puede pasar del límite diario
async function contarConsulta() {
  uso ??= abrirAlmacen('uso-ia', { dia: '', consultas: 0 })
  const hoy = new Date().toLocaleDateString('sv-SE')
  if (uso.datos.dia !== hoy) Object.assign(uso.datos, { dia: hoy, consultas: 0 })
  if (uso.datos.consultas >= ajustes.consultasIaPorDia) throw new Problema('ia.sinCupo')
  uso.datos.consultas++
  await uso.guardar()
}

// Google tiene dos formas de pedir una respuesta en JSON, según el modelo
const formatos = [
  esquema => ({ responseFormat: { text: { mimeType: 'application/json', schema: esquema } } }),
  esquema => ({ responseMimeType: 'application/json', responseJsonSchema: esquema })
]
let formato = 0

async function pedir(cuerpo) {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ajustes.modeloIA)}:generateContent`, {
    method: 'POST',
    // La clave va en la cabecera y no en la dirección, para que no quede en registros
    headers: { 'content-type': 'application/json', 'x-goog-api-key': privado.claveGemini },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(30_000)
  })
}

// Para !estado: cuántas consultas van hoy
export function usoDeIA() {
  uso ??= abrirAlmacen('uso-ia', { dia: '', consultas: 0 })
  const consultas = uso.datos.dia === new Date().toLocaleDateString('sv-SE') ? uso.datos.consultas : 0
  return { consultas, limite: ajustes.consultasIaPorDia }
}

// Le pregunta a Gemini y devuelve un objeto con la forma de "esquema" (JSON Schema).
// La IA solo entrega datos: quien la llame debe revisar que tengan sentido antes de usarlos.
export async function preguntarIA({ instrucciones, texto, esquema }) {
  if (!privado.claveGemini) {
    consola.error('Falta la clave de Gemini. Termux: bash bot.sh ia  |  PC: GEMINI_API_KEY en .env')
    throw new Problema('ia.sinClave')
  }
  await contarConsulta()

  for (let intento = 1; ; intento++) {
    const r = await pedir({
      systemInstruction: { parts: [{ text: instrucciones }] },
      contents: [{ role: 'user', parts: [{ text: texto }] }],
      generationConfig: formatos[formato](esquema)
    })
    if (r.ok) {
      const respuesta = await r.json()
      const partes = respuesta.candidates?.[0]?.content?.parts ?? []
      try {
        return JSON.parse(partes.filter(p => !p.thought).map(p => p.text ?? '').join(''))
      } catch {
        consola.aviso(`Gemini no devolvió una respuesta útil (${respuesta.candidates?.[0]?.finishReason ?? respuesta.promptFeedback?.blockReason ?? 'vacía'})`)
        throw new Problema('ia.noDisponible')
      }
    }

    const { error } = await r.json().catch(() => ({}))
    const motivo = consola.limpiar(error?.message ?? '', 200).replaceAll(privado.claveGemini, '***')
    if (r.status === 400 && formato === 0 && /responseFormat|response_format/.test(motivo)) { formato = 1; continue }
    if (r.status >= 500 && intento < 3) { await esperar(2000 * intento); continue }
    consola.aviso(`Gemini respondió ${r.status}: ${motivo}`)
    if (r.status === 429) throw new Problema('ia.sinCupo')
    if ([401, 403].includes(r.status) || /api key/i.test(motivo)) throw new Problema('ia.claveMala')
    if (r.status === 404) consola.error(`El modelo "${ajustes.modeloIA}" no existe o ya no está. Cambia "modeloIA" en ajustes.json`)
    throw new Problema('ia.noDisponible')
  }
}

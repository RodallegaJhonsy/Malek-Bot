import { exigirLibre, leerContenido, rondaRapida, sinRepetir } from './juegos.js'
import { acierta } from '../utilidades/textos.js'

const CADA = 14

// Juegos de "adivina con pistas": !famoso, !cancion, !marca y !app. Cada uno usa una lista de contenido/pistas.json
export async function adivinaConPistas(ctx, lista) {
  const { sock, chat, responder, frase } = ctx
  exigirLibre(chat)
  const todos = (await leerContenido('pistas'))[lista]
  const x = await sinRepetir(chat, lista, todos, p => p.nombre)
  const correcta = t => acierta(t, [x.nombre, ...x.otros], todos.filter(o => o !== x).map(o => o.nombre))
  const iniciales = x.nombre.split(' ').map(p => p[0] + p.slice(1).replace(/[\p{L}\p{N}]/gu, '▢')).join('  ')
  const pistas = [...x.pistas, `\`\`\`${iniciales}\`\`\``]
  await rondaRapida(ctx, {
    segundos: CADA * pistas.length,
    sueltas: correcta,
    respuesta: x.nombre,
    acierta: correcta,
    preguntar: async () => [
      await responder(frase(`juegos.${lista}`, { pista: pistas[0], cada: CADA, pistas: pistas.length }), `${lista}: ${x.nombre}`)
    ],
    etapas: pistas.slice(1).map((pista, i) => ({
      segundos: CADA * (i + 1),
      enviar: () => sock.sendMessage(chat, { text: frase('juegos.otraPista', { pista, numero: i + 2, pistas: pistas.length }) })
    }))
  })
}

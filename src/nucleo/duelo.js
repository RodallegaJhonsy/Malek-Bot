import { identidades } from '../utilidades/lectura.js'
import { arroba, buscarPersonas, mismaPersona } from '../utilidades/personas.js'

// Juegos de dos, contra el bot o contra alguien mencionado. Lado 1: quien pidió el juego. Lado 2: el rival.
// Devuelve { contraBot, nivel, nombres: { 1, 2 }, mentions, ladoDe(r) }
export async function prepararDuelo({ msg, autor, usuario, datos, datosGrupo, idsDelBot, frase, fallar, ajustes }) {
  const gente = (await datosGrupo())?.participants ?? []
  const mios = [autor, ...identidades(msg.key)]
  let rival = buscarPersonas(gente, msg, datos)[0]
  if (!rival && datos.some(d => d.startsWith('@'))) fallar(frase('juegos.dueloNoEsta'))
  if (rival && mismaPersona(rival, mios)) fallar(frase('juegos.dueloSolo'))
  if (rival && mismaPersona(rival, idsDelBot)) rival = undefined
  return {
    contraBot: !rival,
    nivel: datos.some(d => /^f[aá]cil/i.test(d)) ? 'facil' : datos.some(d => /^dif[ií]cil/i.test(d)) ? 'dificil' : 'normal',
    nombres: { 1: usuario, 2: rival ? arroba(rival) : ajustes.nombreBot },
    mentions: rival ? [rival.id] : [],
    // Sirve para una respuesta y también para quien escribió !rendirse. undefined: no está jugando
    ladoDe(r) {
      const ids = [r.autor, ...(r.ids ?? identidades(r.msg.key))]
      return ids.some(id => mios.includes(id)) ? 1 : rival && mismaPersona(rival, ids) ? 2 : undefined
    }
  }
}

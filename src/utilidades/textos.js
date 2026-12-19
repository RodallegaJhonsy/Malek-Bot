// Cuántas letras hay que cambiar para ir de una palabra a otra
export function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i]
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    fila = nueva
  }
  return fila[b.length]
}

// "Árbol" -> "arbol". La ñ se queda, porque en los juegos es otra letra
export const sinTildes = t =>
  t.trim().toLowerCase().normalize('NFD').replace(/n\u0303/g, 'ñ').replace(/\p{M}/gu, '')

// "¡Es la República Checa!" -> "republica checa"
const SOBRAN = new Set(['el', 'la', 'los', 'las', 'de', 'del', 'y', 'es', 'un', 'una', 'creo', 'que', 'bandera', 'idioma'])
export const normalizar = t =>
  t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .split(' ').filter(p => !SOBRAN.has(p)).join(' ')

// ¿La respuesta es correcta? Perdona errores pequeños de escritura, salvo que se parezca más a otra opción
// (Níger y Nigeria, por ejemplo).
export function acierta(respuesta, correctas, otras = []) {
  const r = normalizar(respuesta)
  if (!r) return false
  const bien = correctas.map(normalizar)
  if (bien.includes(r)) return true
  const mal = otras.map(normalizar).filter(o => !bien.includes(o))
  if (mal.includes(r)) return false
  const cerca = lista => Math.min(...lista.map(x => distancia(r, x)), Infinity)
  const limite = r.length < 5 ? 0 : r.length < 9 ? 1 : 2
  const d = cerca(bien)
  return d <= limite && d < cerca(mal)
}

// Para frases largas (refranes, películas): vale si están casi todas las palabras, aunque falte alguna
export function aciertaFrase(respuesta, correctas) {
  if (acierta(respuesta, correctas)) return true
  const dichas = normalizar(respuesta).split(' ')
  return correctas.some(c => {
    const faltan = normalizar(c).split(' ')
    if (faltan.length < 3) return false
    return faltan.filter(p => dichas.some(d => seParecen(d, p))).length / faltan.length >= 0.75
  })
}

// ¿La respuesta menciona alguna de las claves? "creo que todos tienen dientes" menciona "dientes"
export function menciona(respuesta, claves) {
  const dichas = normalizar(respuesta).split(' ')
  return claves.some(clave => {
    const partes = normalizar(clave).split(' ')
    return partes[0] && dichas.some((_, i) => partes.every((p, j) => dichas[i + j] !== undefined && seParecen(dichas[i + j], p)))
  })
}
const seParecen = (a, b) => a === b || (b.length > 4 && distancia(a, b) <= 1)

// "1.500", "5 mil", "3,2 millones" o "9,58" -> número. undefined si no hay ninguno
export function leerNumero(texto) {
  let total
  for (const [, cifra, escala] of texto.toLowerCase().matchAll(/(\d[\d.,' ]*)\s*(mil(?![a-z])|mill[oó]n(?:es)?|millon(?:es)?)?/g)) {
    const limpia = cifra.trim().replace(/[.,]+$/, '')
    const n = /^\d{1,3}([.,' ]\d{3})+$/.test(limpia) ? Number(limpia.replace(/\D/g, '')) : Number(limpia.replace(',', '.'))
    if (!Number.isFinite(n)) return undefined
    total = (total ?? 0) + n * (!escala ? 1 : escala === 'mil' ? 1e3 : 1e6)
    if (!escala) break
  }
  return total
}

// 1234567.5 -> "1.234.567,5"
export const numeroBonito = n => {
  const [entero, decimal] = String(Math.round(n * 100) / 100).split('.')
  return entero.replace(/\B(?=(\d{3})+$)/g, '.') + (decimal ? `,${decimal}` : '')
}

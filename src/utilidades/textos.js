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

// Reglas de las damas sencillas. Las fichas son números: 1 y 2 de cada lado, 11 y 22 cuando son reinas.
// El lado 1 juega de abajo hacia arriba. Una casilla es fila * lado + columna, desde arriba.
const DIAGONALES = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
export const duenoDe = f => (f ? f % 10 : 0)
export const esReina = f => f > 10

export const tableroInicial = lado => Array.from({ length: lado * lado }, (_, i) => {
  const fila = Math.floor(i / lado)
  if ((fila + i % lado) % 2 === 0) return 0
  const filas = lado / 2 - 1
  return fila < filas ? 2 : fila >= lado - filas ? 1 : 0
})

// Pasos de una ficha: { a, come }. "come" es la casilla del rival que salta, si salta
export function pasosDe(t, lado, i, soloComer = false) {
  const ficha = t[i]
  const yo = duenoDe(ficha)
  const fila = Math.floor(i / lado), col = i % lado
  const pasos = []
  for (const [df, dc] of DIAGONALES) {
    if (!esReina(ficha) && df !== (yo === 1 ? -1 : 1)) continue
    const casilla = n => {
      const f = fila + df * n, c = col + dc * n
      return f >= 0 && f < lado && c >= 0 && c < lado ? f * lado + c : -1
    }
    const a = casilla(1), b = casilla(2)
    if (a < 0) continue
    if (!t[a]) { if (!soloComer) pasos.push({ a }) } else if (duenoDe(t[a]) !== yo && b >= 0 && !t[b]) pasos.push({ a: b, come: a })
  }
  return pasos
}

// Mueve y corona. Devuelve { t, coronada }
export function mover(t, lado, de, { a, come }) {
  const nuevo = [...t]
  let ficha = nuevo[de]
  nuevo[de] = 0
  if (come !== undefined) nuevo[come] = 0
  const meta = duenoDe(ficha) === 1 ? 0 : lado - 1
  const coronada = !esReina(ficha) && Math.floor(a / lado) === meta
  if (coronada) ficha *= 11
  nuevo[a] = ficha
  return { t: nuevo, coronada }
}

// Turnos completos de un lado, con las capturas en cadena: { t, camino, comidas }
export function turnosDe(t, lado, yo) {
  const turnos = []
  const seguir = (tab, de, camino, comidas, corono) => {
    const mas = corono ? [] : pasosDe(tab, lado, de, true)
    if (!mas.length) return turnos.push({ t: tab, camino, comidas })
    for (const p of mas) { const m = mover(tab, lado, de, p); seguir(m.t, p.a, [...camino, p.a], comidas + 1, m.coronada) }
  }
  t.forEach((f, i) => {
    if (duenoDe(f) !== yo) return
    for (const p of pasosDe(t, lado, i)) {
      const m = mover(t, lado, i, p)
      if (p.come === undefined) turnos.push({ t: m.t, camino: [i, p.a], comidas: 0 })
      else seguir(m.t, p.a, [i, p.a], 1, m.coronada)
    }
  })
  return turnos
}

function valor(t, lado, yo) {
  let n = 0
  t.forEach((f, i) => {
    if (!f) return
    const fila = Math.floor(i / lado)
    const avance = duenoDe(f) === 1 ? lado - 1 - fila : fila
    n += (duenoDe(f) === yo ? 1 : -1) * (esReina(f) ? 175 : 100 + avance * 4)
  })
  return n
}
// Mira varias jugadas hacia adelante y descarta las ramas que ya no pueden mejorar
function buscar(t, lado, turno, fondo, alfa, beta) {
  const turnos = turnosDe(t, lado, turno)
  if (!turnos.length) return -100000 - fondo // quien no puede mover, pierde
  if (!fondo) return valor(t, lado, turno)
  turnos.sort((a, b) => b.comidas - a.comidas)
  for (const x of turnos) {
    alfa = Math.max(alfa, -buscar(x.t, lado, 3 - turno, fondo - 1, -beta, -alfa))
    if (alfa >= beta) break
  }
  return alfa
}
// Todas las mejores jugadas para un lado
export function mejoresTurnos(t, lado, yo, fondo) {
  const notas = turnosDe(t, lado, yo).map(x => ({ x, nota: -buscar(x.t, lado, 3 - yo, fondo - 1, -Infinity, Infinity) }))
  const mejor = Math.max(...notas.map(n => n.nota))
  return notas.filter(n => n.nota === mejor).map(n => n.x)
}

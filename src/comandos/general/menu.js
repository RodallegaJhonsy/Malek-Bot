export default {
  nombre: 'menu',
  alias: ['ayuda', 'help', 'comandos'],
  emoji: '📜',
  descripcion: 'Muestra todos los comandos',
  uso: '[comando]',

  async ejecutar({ responder, fallar, frase, categorias, datos, comandos, esDueno, rango, usoDe }) {
    if (datos[0]) {
      const c = comandos.buscar(datos[0])
      if (!c) fallar(frase('menu.noEncontrado', { buscado: datos[0].slice(0, 20) }))
      return responder(frase('menu.detalle', {
        emoji: c.emoji,
        comando: c.nombre,
        descripcion: c.descripcion,
        uso: usoDe(c),
        alias: c.alias.join(', ') || '-',
        permiso: frase(`permisos.${c.permiso}`)
      }))
    }

    const visibles = comandos.lista().filter(c => c.permiso !== 'dueno' || esDueno)
    // Primero en el orden de mensajes.json; las carpetas que no estén allí van al final
    const usadas = new Set(visibles.map(c => c.categoria))
    const orden = [...categorias().filter(c => usadas.delete(c)), ...usadas]

    const partes = [frase('menu.encabezado', { total: visibles.length, rango: frase(`rangos.${rango}`) })]
    for (const categoria of orden) {
      partes.push(frase('menu.categoria', {
        categoria: frase(`categorias.${categoria}.titulo`) || categoria,
        emoji: frase(`categorias.${categoria}.emoji`) || '📁'
      }))
      for (const c of visibles.filter(c => c.categoria === categoria)) {
        partes.push(frase('menu.comando', { emoji: c.emoji, comando: c.nombre, uso: usoDe(c), descripcion: c.descripcion }))
      }
    }
    partes.push(frase('menu.pie'))
    await responder(partes.join('\n'), `menú con ${visibles.length} comandos`)
  }
}

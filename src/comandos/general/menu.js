export default {
  nombre: 'menu',
  alias: ['ayuda', 'help', 'comandos'],
  emoji: '📋',
  descripcion: 'Muestra todos los comandos',
  uso: '[comando]',

  async ejecutar({ responder, fallar, frase, datos, comandos, esDueno, usoDe }) {
    if (datos[0]) {
      const c = comandos.buscar(datos[0])
      if (!c) fallar(frase('menu.noEncontrado', { comando: datos[0] }))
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
    const partes = [frase('menu.encabezado', { total: visibles.length })]
    for (const categoria of new Set(visibles.map(c => c.categoria))) {
      // Una carpeta nueva funciona sin tocar mensajes.json: usa el nombre de la carpeta
      const titulo = frase(`categorias.${categoria}`) || categoria[0].toUpperCase() + categoria.slice(1)
      partes.push(frase('menu.categoria', { categoria: titulo }))
      for (const c of visibles.filter(c => c.categoria === categoria)) {
        partes.push(frase('menu.comando', { emoji: c.emoji, comando: c.nombre, uso: usoDe(c), descripcion: c.descripcion }))
      }
    }
    partes.push(frase('menu.pie'))
    await responder(partes.filter(Boolean).join('\n'))
  }
}

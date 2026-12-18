const fecha = segundos =>
  new Date(segundos * 1000).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })

export default {
  nombre: 'info',
  alias: ['infogrupo'],
  emoji: 'ℹ️',
  descripcion: 'Muestra los datos del grupo',
  permiso: 'admin',

  async ejecutar({ responder, frase, datosGrupo }) {
    const g = await datosGrupo()
    const descripcion = [...(g.desc ?? '').trim()]
    await responder(frase('grupo.info', {
      nombre: g.subject,
      personas: g.participants.length,
      admins: g.participants.filter(p => p.admin).length,
      creado: g.creation ? fecha(g.creation) : 'no se sabe',
      escriben: g.announce ? 'solo admins 🔒' : 'todos 🔓',
      editan: g.restrict ? 'solo admins' : 'todos',
      descripcion: descripcion.length ? descripcion.slice(0, 500).join('') : 'Sin descripción'
    }))
  }
}

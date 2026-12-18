export default {
  nombre: 'tagall',
  alias: ['todos'],
  emoji: '📣',
  descripcion: 'Avisa a todo el grupo',
  uso: '[mensaje]',
  permiso: 'admin',

  async ejecutar({ responder, frase, texto, datosGrupo }) {
    const { participants } = await datosGrupo()
    await responder({
      text: frase('grupo.todos', { mensaje: texto || frase('grupo.todosSinTexto') }),
      mentions: participants.map(p => p.id)
    }, `avisó a ${participants.length} personas`)
  }
}

import { tabla } from '../../nucleo/progreso.js'

export default {
  nombre: 'top',
  alias: ['ranking', 'lb', 'leaderboard'],
  emoji: '🏆',
  descripcion: 'Los que más experiencia tienen en el grupo',
  soloGrupo: true,
  ejecutar: ctx => tabla(ctx, 'xp', 'top')
}

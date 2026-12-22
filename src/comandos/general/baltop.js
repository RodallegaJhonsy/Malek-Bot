import { tabla } from '../../nucleo/progreso.js'

export default {
  nombre: 'baltop',
  alias: ['ricos', 'topmonedas'],
  emoji: '💰',
  descripcion: 'Los que más monedas tienen en el grupo',
  soloGrupo: true,
  ejecutar: ctx => tabla(ctx, 'monedas', 'baltop')
}

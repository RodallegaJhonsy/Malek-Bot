import { adivinaConPistas } from '../../nucleo/pistas.js'

export default {
  nombre: 'marca',
  alias: ['marcas', 'logo'],
  emoji: '🏷️',
  descripcion: 'Adivina la marca con pistas',
  ejecutar: ctx => adivinaConPistas(ctx, 'marcas')
}

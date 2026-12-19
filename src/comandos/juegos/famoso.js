import { adivinaConPistas } from '../../nucleo/pistas.js'

export default {
  nombre: 'famoso',
  alias: ['famosos', 'personaje'],
  emoji: '🌟',
  descripcion: 'Adivina el famoso con pistas',
  ejecutar: ctx => adivinaConPistas(ctx, 'famosos')
}

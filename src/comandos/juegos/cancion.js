import { adivinaConPistas } from '../../nucleo/pistas.js'

export default {
  nombre: 'cancion',
  alias: ['canciones', 'musica'],
  emoji: '🎵',
  descripcion: 'Adivina la canción con pistas',
  ejecutar: ctx => adivinaConPistas(ctx, 'canciones')
}

import { jidNormalizedUser } from 'baileys'
import { abrirAlmacen } from '../utilidades/almacen.js'

// Lo que decide el dueño: grupos donde el bot está apagado y personas que no pueden usarlo. datos/control.json
let almacen
const abrir = () => (almacen ??= abrirAlmacen('control', { apagados: [], bloqueados: [] }))
export const guardarControl = () => abrir().guardar()
export const control = () => abrir().datos

export const estaApagado = chat => control().apagados.includes(chat)
const normal = ids => ids.filter(Boolean).map(jidNormalizedUser)
export const bloqueoDe = ids => control().bloqueados.find(b => b.ids.some(id => normal(ids).includes(id)))

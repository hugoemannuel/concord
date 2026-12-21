// Cópia de frontend/.../servers/lib/channelSidebar.ts (channelSlug) e de chat/lib/slowmode.ts (as opções do modo
// lento): mantenha iguais.

/** Nome do canal no formato do servidor: minúsculas, espaços viram hífen. */
export function channelSlug(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-')
}

/** O nome do canal nos títulos e avisos: o # é só dos de texto. */
export const channelTitle = (channel: { name: string; type: string }): string => (channel.type === 'text' ? `#${channel.name}` : channel.name)

/** Os intervalos aceitos pelo servidor (os do Discord); 0 = desligado. */
const SLOWMODE_VALUES = [0, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 21600]

/** "30 s", "2 min", "6 h". */
export function slowmodeLabel(seconds: number): string {
  if (seconds >= 3600) return `${seconds / 3600} h`
  if (seconds >= 60) return `${seconds / 60} min`
  return `${seconds} s`
}

/** Opções do seletor "Modo lento" (Editar canal). */
export const SLOWMODE_OPTIONS = SLOWMODE_VALUES.map((value) => ({ value, label: value === 0 ? 'Desligado' : slowmodeLabel(value) }))

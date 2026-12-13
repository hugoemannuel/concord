/**
 * Cena das telas de conta (a "porta da Salinha"): a luz da luminária em cada
 * tela, o bilhete escrito à mão e pequenos formatos. Funções puras.
 */

export type AuthScreen =
  | 'login'
  | 'cad1'
  | 'cad2'
  | 'cad3'
  | 'pronto'
  | 'esqueci'
  | 'enviado'
  | 'nova'
  | 'confirmado'
  | 'entrando'

/** Bilhete escrito à mão ao lado da luminária, um por tela. */
export const AUTH_NOTES: Record<AuthScreen, string> = {
  login: 'deixei a luz acesa pra você',
  cad1: 'pode ser apelido!',
  cad2: 'só mando o link, prometo',
  cad3: 'ninguém vê sua idade',
  pronto: 'a salinha é sua também',
  esqueci: 'acontece com todo mundo',
  enviado: 'olha o spam também!',
  nova: 'senha nova, vida nova',
  confirmado: 'tudo certinho',
  entrando: 'a turma tá aí'
}

/** Luz base de cada tela e quanto ela cresce com os campos preenchidos. */
const LIGHT: Record<AuthScreen, [base: number, grow: number]> = {
  login: [0.3, 0.5],
  cad1: [0.5, 0.15],
  cad2: [0.68, 0.14],
  cad3: [0.86, 0],
  pronto: [1, 0],
  esqueci: [0.4, 0.2],
  enviado: [0.75, 0],
  nova: [0.5, 0.3],
  confirmado: [1, 0],
  entrando: [1, 0]
}

const FAILED_LIGHT = 0.3

/** Brilho da luminária (0 a 1). `filled`: fração dos campos preenchidos. */
export function lampLevel(screen: AuthScreen, filled: number, failed = false): number {
  if (failed) return FAILED_LIGHT
  const [base, grow] = LIGHT[screen]
  return base + grow * Math.min(1, Math.max(0, filled))
}

/** A luz pisca e acende de vez ao entrar (como no topo da landing). */
export const FLICKER_STEPS = [0.95, 0.12, 1, 0.35, 1]
export const FLICKER_STEP_MS = 110

/** Rótulo do botão de reenviar o link enquanto a espera corre. */
export function resendLabel(seconds: number): string {
  if (seconds <= 0) return 'Reenviar link'
  const min = Math.floor(seconds / 60)
  const sec = String(seconds % 60).padStart(2, '0')
  return `Reenviar em ${min}:${sec}`
}

// Degradês dos avatares de exemplo da landing (dado, não estilo do tema).
const AVATAR_GRADIENTS = [
  'linear-gradient(135deg,#5fd38a,#1f8a6a)',
  'linear-gradient(135deg,#ff9a3d,#e0457b)',
  'linear-gradient(135deg,#7c86ff,#3a1c9a)',
  'linear-gradient(135deg,#4cc9f0,#3a1c9a)'
]

/** Inicial e cor do avatar provisório (antes de a pessoa escolher foto). */
export function avatarFor(name: string): { initial: string; gradient: string } {
  const clean = name.trim()
  let hash = 0
  for (const c of clean) hash = (hash * 31 + c.charCodeAt(0)) % 997
  return {
    initial: clean ? [...clean][0].toUpperCase() : '?',
    gradient: AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]
  }
}

/** Fração dos campos já preenchidos (acende a luminária aos poucos). */
export function filledFraction(fields: string[]): number {
  if (fields.length === 0) return 1
  return fields.filter((f) => f.trim() !== '').length / fields.length
}

/** Classes do input conforme o que ele tem em volta. */
export function authInputClass(prefix: boolean, reveal: boolean, bad: boolean): string {
  return ['glass-input', prefix && 'pl-8', reveal && 'pr-12', bad && 'border-danger']
    .filter(Boolean)
    .join(' ')
}

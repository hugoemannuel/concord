import * as SecureStore from 'expo-secure-store'
import { readSavedTheme } from './savedTheme'

// Temporada de Natal 2026 (ADR 0101), adaptada do desktop (features/seasonal/lib/natalSeason.ts): o Natal entra por cima
// do tema da pessoa sem regravá-lo. Fica aqui porque as cores são lidas na abertura, antes de qualquer tela (ADR 0134).

export const NATAL_THEME_ID = 'natal'

/** Uma chave por edição: o "desabilitar" de 2026 não vale para outro ano. */
const KEY = 'salinha.natal.2026'

/** De 1º de dezembro a 5 de janeiro, na data do aparelho. */
const SEASON_START = new Date(2026, 11, 1)
const SEASON_END = new Date(2027, 0, 6)

export interface NatalPrefs {
  /** O Natal por cima do tema da pessoa: false = ela voltou para o tema dela. */
  layer: boolean
  /** A pessoa escolheu "Natal" na Aparência: vale mesmo para quem não o recebe sozinho (Alto contraste). */
  chosen: boolean
  /** Neve caindo por cima do app. */
  snow: boolean
  /** O trenó passando e os presentes caindo, de vez em quando. */
  fun: boolean
}

export const DEFAULT_NATAL_PREFS: NatalPrefs = { layer: true, chosen: false, snow: true, fun: true }

/** Valor salvo → preferências válidas (lixo, vazio ou campo estranho = padrão). Nunca lança. */
export function readNatalPrefs(): NatalPrefs {
  try {
    const saved = JSON.parse(SecureStore.getItem(KEY) ?? 'null') as Record<string, unknown> | null
    const valid = Object.keys(DEFAULT_NATAL_PREFS).filter((key) => typeof saved?.[key] === 'boolean')
    return { ...DEFAULT_NATAL_PREFS, ...Object.fromEntries(valid.map((key) => [key, saved?.[key]])) }
  } catch {
    return { ...DEFAULT_NATAL_PREFS }
  }
}

/** Grava por cima do que já estava salvo e devolve o resultado. */
export function writeNatalPrefs(patch: Partial<NatalPrefs>): NatalPrefs {
  const next = { ...readNatalPrefs(), ...patch }
  SecureStore.setItem(KEY, JSON.stringify(next))
  return next
}

/** Nos testes começa sem relógio (temporada fechada), para a suíte não mudar conforme o dia em que roda. */
let clock: (() => Date) | null = process.env.NODE_ENV === 'test' ? null : () => new Date()

export function setSeasonClock(next: (() => Date) | null): void {
  clock = next
}

/** Estamos na temporada (com o Natal ligado ou não). */
export function natalSeasonOpen(): boolean {
  const now = clock?.()
  return now !== undefined && now >= SEASON_START && now < SEASON_END
}

/**
 * O Natal vale nesta abertura? Quem usa "Alto contraste" não o recebe sozinho: ele é translúcido sobre uma arte.
 */
export function natalInUse(): boolean {
  if (!natalSeasonOpen()) return false
  const { layer, chosen } = readNatalPrefs()
  return layer && (chosen || readSavedTheme()?.preference !== 'high-contrast')
}

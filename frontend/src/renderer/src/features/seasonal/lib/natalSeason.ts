// Temporada de Natal 2026 (ADR 0101): o tema "Natal" entra por cima da escolha
// de tema da pessoa, sem regravá-la. Aqui ficam a janela de datas, o que a
// pessoa ligou ou desligou neste aparelho e a pergunta "a camada vale agora?".
// Sem DOM: quem aplica o tema é o settings/store/themeStore.

export const NATAL_THEME_ID = 'natal'

/** Uma chave por edição: o "desabilitar" de 2026 não vale para outro ano. */
export const NATAL_STORAGE_KEY = 'salinha.natal.2026'

/**
 * De 1º de dezembro a 5 de janeiro, na data do aparelho. Depois disso nada do
 * Natal pode ser ligado: o tema e o pacote de sons saem das listas.
 */
const SEASON_START = new Date(2026, 11, 1)
const SEASON_END = new Date(2027, 0, 6)

export interface NatalPrefs {
  /** O Natal por cima do tema da pessoa: false = ela voltou para o tema dela. */
  layer: boolean
  /**
   * A pessoa escolheu "Natal" na Aparência: a camada vale mesmo para quem não a
   * recebe sozinho (Alto contraste). Continua sendo camada: o tema de antes
   * fica guardado e o Natal sai no fim da temporada.
   */
  chosen: boolean
  /** Neve caindo por cima do app. */
  snow: boolean
  /** Sons natalinos no lugar do pacote padrão. */
  sounds: boolean
  /** O trenó do Papai Noel passando e os presentes caindo, de vez em quando. */
  fun: boolean
}

export const DEFAULT_NATAL_PREFS: NatalPrefs = { layer: true, chosen: false, snow: true, sounds: true, fun: true }

const PREF_KEYS = Object.keys(DEFAULT_NATAL_PREFS) as (keyof NatalPrefs)[]

export function inNatalSeason(now: Date): boolean {
  return now >= SEASON_START && now < SEASON_END
}

function parseJson(raw: string | null | undefined): unknown {
  try {
    return JSON.parse(raw ?? '')
  } catch {
    return null
  }
}

/** Valor salvo → preferências válidas (lixo, vazio ou campo estranho = padrão). */
export function parseNatalPrefs(raw: string | null | undefined): NatalPrefs {
  const saved = parseJson(raw)
  const prefs = { ...DEFAULT_NATAL_PREFS }
  if (!saved || typeof saved !== 'object') return prefs
  for (const key of PREF_KEYS) {
    const value = (saved as Record<string, unknown>)[key]
    if (typeof value === 'boolean') prefs[key] = value
  }
  return prefs
}

/**
 * O que foi gravado nesta sessão: vale quando o armazenamento não responde ou
 * quando a última gravação falhou (cota cheia: ele lê, mas não guarda).
 */
let session: NatalPrefs | null = null
let writeFailed = false

export function readNatalPrefs(): NatalPrefs {
  if (writeFailed && session) return session
  try {
    return parseNatalPrefs(localStorage.getItem(NATAL_STORAGE_KEY))
  } catch {
    return session ?? { ...DEFAULT_NATAL_PREFS }
  }
}

/** Grava por cima do que já estava salvo e devolve o resultado. */
export function writeNatalPrefs(patch: Partial<NatalPrefs>): NatalPrefs {
  const next = { ...readNatalPrefs(), ...patch }
  session = next
  try {
    localStorage.setItem(NATAL_STORAGE_KEY, JSON.stringify(next))
    writeFailed = false
  } catch {
    // Sem armazenamento: vale só até fechar o app.
    writeFailed = true
  }
  return next
}

/**
 * O relógio da temporada. Nos testes começa sem relógio (camada desligada),
 * para a suíte não mudar de resultado conforme o dia em que roda.
 */
let clock: (() => Date) | null = import.meta.env.MODE === 'test' ? null : () => new Date()

export function setSeasonClock(next: (() => Date) | null): void {
  clock = next
}

/** Estamos na temporada (com a camada ligada ou não). */
export function natalSeasonOpen(): boolean {
  return clock !== null && inNatalSeason(clock())
}

/** Milissegundos até a temporada acabar; null fora dela (ou sem relógio). */
export function msUntilSeasonEnd(): number | null {
  if (clock === null) return null
  const now = clock()
  return inNatalSeason(now) ? SEASON_END.getTime() - now.getTime() : null
}

/** A camada vale agora: estamos na temporada e a pessoa não desabilitou. */
export function natalLayerOn(): boolean {
  return natalSeasonOpen() && readNatalPrefs().layer
}

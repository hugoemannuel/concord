import type { NativeLiveBounds, NativeLiveSource } from '../../shared/nativeLive'
import { hwndFromSourceId } from '../screen/screenAudio'

// A fonte da live nativa no Windows. O renderer nunca diz o que transmitir: o
// main guarda o que a pessoa escolheu no seletor (ou a janela do jogo) e gasta a
// escolha uma vez só. A mesma fonte só vale de novo para continuar a mesma live
// (a sala trocou, o motor caiu), nunca depois de a pessoa parar.

/** "screen:<n>:0" → n (a ordem dos monitores no Windows). */
export function screenIndexFromSourceId(sourceId: string): number | null {
  const match = /^screen:(\d+)(?::|$)/.exec(sourceId)
  return match ? Number(match[1]) : null
}

/** A fonte do desktopCapturer no formato do helper; null = id que não é tela nem janela. */
export function toNativeSource(
  sourceId: string,
  bounds: NativeLiveBounds | null
): NativeLiveSource | null {
  const hwnd = hwndFromSourceId(sourceId)
  if (hwnd !== null) return { kind: 'window', hwnd: Number(hwnd) }
  const index = screenIndexFromSourceId(sourceId)
  if (index === null) return null
  return bounds ? { kind: 'screen', index, bounds } : { kind: 'screen', index }
}

export interface HeldSource {
  /** Id do desktopCapturer: serve ao Chromium se o motor nativo falhar. */
  id: string
  source: NativeLiveSource
}

/** Da escolha ao começo: o token e a sala levam poucos segundos. */
export const CHOICE_TTL_MS = 60_000
/** Depois de cair, quanto a mesma fonte ainda serve para continuar a live. */
export const RESUME_TTL_MS = 30_000

interface Held extends HeldSource {
  /** Até quando vale; null = a live está no ar com ela. */
  until: number | null
}

export class LiveSourceGrant {
  private chosen: Held | null = null
  private current: Held | null = null

  constructor(private readonly now: () => number = Date.now) {}

  /** A pessoa escolheu agora. */
  choose(held: HeldSource): void {
    this.chosen = { ...held, until: this.now() + CHOICE_TTL_MS }
  }

  /** Para começar uma live: a escolha recém-feita, uma vez só. */
  take(): HeldSource | null {
    const held = this.fresh(this.chosen)
    this.chosen = null
    if (held) this.current = { ...held, until: null }
    return held
  }

  /** Para continuar a mesma live: a fonte no ar, ou a que acabou de cair. */
  again(): HeldSource | null {
    const held = this.fresh(this.current)
    if (held) this.current = { ...held, until: null }
    return held
  }

  /** Para a reserva (Chromium): a escolha não usada ou a que caiu; gasta as duas. */
  handOver(): HeldSource | null {
    const held = this.fresh(this.chosen) ?? this.fresh(this.current)
    this.clear()
    return held
  }

  /** A live caiu sem ninguém pedir: a fonte ainda vale por pouco tempo. */
  dropped(): void {
    if (this.current) this.current = { ...this.current, until: this.now() + RESUME_TTL_MS }
  }

  /** A pessoa parou (ou a live acabou bem): nada sobra. */
  clear(): void {
    this.chosen = null
    this.current = null
  }

  private fresh(held: Held | null): HeldSource | null {
    if (!held || (held.until !== null && this.now() > held.until)) return null
    return { id: held.id, source: held.source }
  }
}

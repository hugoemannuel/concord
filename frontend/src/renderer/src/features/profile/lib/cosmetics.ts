import { profileMediaSrc } from './profileMedia'

// Faixa (imagem atrás do nome nas listas) e moldura do avatar (#482, #molduras-preset).
// Os modos da faixa são os do backend (internal/cosmetics); cosmetics.test.ts confere a lista.

export const NAMEPLATE_MODES = ['off', 'banner', 'custom'] as const
export type NameplateMode = (typeof NAMEPLATE_MODES)[number]

/** Modo seguro: desconhecido vira "off" (sem faixa). */
export function resolveNameplateMode(raw: unknown): NameplateMode {
  return NAMEPLATE_MODES.find((m) => m === raw) ?? 'off'
}

/** A moldura é maior que o avatar, como a decoração do Discord. */
export const DECORATION_SCALE = 1.25

/** Lado e deslocamento da moldura centralizada por cima do avatar. */
export function decorationBox(size: number): { side: number; offset: number } {
  const side = Math.round(size * DECORATION_SCALE)
  return {
    side,
    offset: -Math.round((side - size) / 2)
  }
}

export type MediaAnimate = 'always' | 'hover' | 'never'

/** Retorna true quando o sistema operacional pede movimento reduzido. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * As camadas de uma faixa/moldura. Nas listas só o quadro parado é baixado;
 * o animado entra (`moving`) só com a linha ativa (hover/foco) e sai depois,
 * para a lista de um servidor cheio não baixar dezenas de animações.
 */
export function mediaLayers(
  url: string | null | undefined,
  apiBase: string,
  { animate, active }: { animate: MediaAnimate; active: boolean }
): { still: string | null; moving: string | null } {
  const effectiveAnimate: MediaAnimate = prefersReducedMotion() ? 'never' : animate
  const still = profileMediaSrc(url, apiBase, { animate: effectiveAnimate === 'always' })
  const animated = still !== null && profileMediaSrc(url, apiBase) !== still
  const moving =
    animated && effectiveAnimate === 'hover' && active ? profileMediaSrc(url, apiBase) : null
  return { still, moving }
}

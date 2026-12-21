import type { TopicPlace } from './topicRoute'

export interface TopicSpot {
  topicId: string | undefined
  place: TopicPlace
}

/**
 * Onde pôr o foco quando o botão usado some com a mudança (o cabeçalho troca de
 * lugar ou o tópico fecha), do preferido para o reserva.
 */
export function topicFocusTargets(before: TopicSpot, now: TopicSpot): string[] {
  if (before.place === 'none' || before.place === now.place) return []
  if (now.place !== 'none') return ['[data-topic-toggle]', '[data-topic-exit]']
  return [`[data-topic="${before.topicId}"]`, '[data-topics-button]']
}

/** Foca o primeiro que está à vista, se o foco se perdeu; quem já focou outra coisa fica. */
export function focusFirst(selectors: string[]): void {
  if (document.activeElement !== document.body) return
  const visible = selectors
    .flatMap((selector) => [...document.querySelectorAll<HTMLElement>(selector)])
    .find((el) => el.offsetParent !== null)
  visible?.focus({ preventScroll: true })
}

import { describe, expect, it } from 'vitest'
import { topicFocusTargets } from './topicFocus'

describe('topicFocusTargets', () => {
  const at = (topicId: string | undefined, place: 'none' | 'panel' | 'full') => ({ topicId, place })

  it('alternou a tela cheia: o botão que alterna; se ele não cabe, o de sair', () => {
    expect(topicFocusTargets(at('t1', 'panel'), at('t1', 'full'))).toEqual([
      '[data-topic-toggle]',
      '[data-topic-exit]'
    ])
  })

  it('fechou: a linha ou o cartão dele; sem nenhum à vista, o botão de tópicos', () => {
    expect(topicFocusTargets(at('t1', 'full'), at(undefined, 'none'))).toEqual([
      '[data-topic="t1"]',
      '[data-topics-button]'
    ])
  })

  it('abriu, trocou de tópico ou nada mudou: não mexe no foco', () => {
    expect(topicFocusTargets(at(undefined, 'none'), at('t1', 'panel'))).toEqual([])
    expect(topicFocusTargets(at('t1', 'panel'), at('t2', 'panel'))).toEqual([])
    expect(topicFocusTargets(at('t1', 'panel'), at('t1', 'panel'))).toEqual([])
  })
})

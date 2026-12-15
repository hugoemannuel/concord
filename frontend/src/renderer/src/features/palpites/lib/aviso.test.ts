import { describe, expect, it } from 'vitest'
import type { Palpite } from '../api/palpites'
import { openedMessage, type OpenedContext } from './aviso'

const palpite = (over: Partial<Palpite> = {}): Palpite => ({
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'open',
  winner: '',
  closes_at: '2026-12-03T12:03:00Z',
  created_at: '2026-12-03T12:00:00Z',
  total_a: 0,
  total_b: 0,
  count_a: 0,
  count_b: 0,
  auto: null,
  my: null,
  ...over
})

const NAMES: Record<string, string> = { ana: 'Ana', mugis: 'Mugis', eu: 'Eu' }

const ctx = (over: Partial<OpenedContext> = {}): OpenedContext => ({
  known: [],
  myId: 'eu',
  callId: 'c1',
  panelFor: null,
  nameOf: (id) => NAMES[id] ?? 'Alguém',
  ...over
})

describe('aviso de palpite aberto na call', () => {
  it('outra pessoa abriu na live de alguém: diz quem abriu, de quem é a live e a pergunta', () => {
    expect(openedMessage(palpite(), ctx())).toBe(
      'Ana abriu um palpite na live de Mugis: Mugis ganha essa?'
    )
  })

  it('quem transmite abriu o próprio palpite: sem repetir o nome', () => {
    expect(openedMessage(palpite({ opener_id: 'mugis' }), ctx())).toBe(
      'Mugis abriu um palpite: Mugis ganha essa?'
    )
  })

  it('abriram na minha live', () => {
    expect(openedMessage(palpite({ sharer_id: 'eu' }), ctx())).toBe(
      'Ana abriu um palpite na sua live: Mugis ganha essa?'
    )
  })

  it('quem saiu da call vira "Alguém"', () => {
    expect(openedMessage(palpite({ opener_id: 'sumiu' }), ctx())).toBe(
      'Alguém abriu um palpite na live de Mugis: Mugis ganha essa?'
    )
  })

  it('não avisa quem abriu', () => {
    expect(openedMessage(palpite(), ctx({ myId: 'ana' }))).toBeNull()
  })

  it('não avisa de novo um palpite que a pessoa já conhece', () => {
    expect(openedMessage(palpite(), ctx({ known: [palpite()] }))).toBeNull()
  })

  it('não avisa o que não está mais aberto nem o que já tem pontos (não acabou de abrir)', () => {
    expect(openedMessage(palpite({ status: 'locked' }), ctx())).toBeNull()
    expect(openedMessage(palpite({ status: 'cancelled' }), ctx())).toBeNull()
    expect(openedMessage(palpite({ total_a: 50, count_a: 1 }), ctx())).toBeNull()
  })

  it('não avisa palpite de outra call nem com o painel daquela live já aberto', () => {
    expect(openedMessage(palpite(), ctx({ callId: 'c2' }))).toBeNull()
    expect(openedMessage(palpite(), ctx({ callId: null }))).toBeNull()
    expect(openedMessage(palpite(), ctx({ panelFor: 'mugis' }))).toBeNull()
    // Painel aberto em outra live: avisa.
    expect(openedMessage(palpite(), ctx({ panelFor: 'caio' }))).not.toBeNull()
  })
})

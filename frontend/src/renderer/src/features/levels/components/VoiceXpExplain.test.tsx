import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { explainVoiceXp, type VoiceXpInput } from '../lib/voiceXpExplain'

// O hook puxa a chamada (áudio); aqui só interessa o que o cartão mostra.
vi.mock('../hooks/useVoiceXpView', () => ({ useVoiceXpView: vi.fn() }))

import { VoiceXpExplainView } from './VoiceXpExplain'

const me = {
  user_id: 'u1',
  level: 12,
  xp: 5000,
  xp_into_level: 1360,
  xp_for_next: 1420,
  voice_seconds: 4500
}
const render = (extra: Partial<VoiceXpInput> = {}): string =>
  renderToStaticMarkup(
    <VoiceXpExplainView
      view={explainVoiceXp({
        me,
        pauseReason: null,
        group: null,
        event: null,
        christmas: 0,
        ...extra
      })}
    />
  )

describe('VoiceXpExplain', () => {
  it('responde quanto falta, como se ganha, o que aumenta e o que faz parar', () => {
    const html = render()
    expect(html).toContain('Ganhando 10 XP por minuto')
    expect(html).toContain('Faltam 60 XP para o nível 13')
    expect(html).toContain('1 h 15 min de call no total')
    for (const title of ['Como ganhar', 'O que aumenta agora', 'O que faz parar'])
      expect(html).toContain(title)
    expect(html).toContain('10 XP a cada minuto completo de call')
    expect(html).toContain('No chat: 5 XP por mensagem ao conversar com outra pessoa')
    expect(html).toContain('Ficar 10 minutos sem falar')
  })

  it('pausado: o motivo e o que fazer vêm antes de tudo', () => {
    const html = render({ pauseReason: 'no_listeners' })
    expect(html).toMatch(/^<div[^>]*><div role="status"/)
    expect(html.indexOf('XP pausado: falta alguém ouvindo')).toBeLessThan(html.indexOf('Faltam 60'))
    expect(html).not.toContain('Ganhando')
  })

  it('os bônus de agora com o valor; o total só com mais de um', () => {
    const one = render({ group: { percent: 150, eligible: 5 } })
    expect(one).toContain('5 pessoas ganhando XP')
    expect(one).toContain('1,5x')
    expect(one).not.toContain('Tudo junto')
    const two = render({
      group: { percent: 150, eligible: 5 },
      event: { name: 'Happy Hour', percent: 200, remaining: '12:04' }
    })
    expect(two).toContain('Happy Hour, termina em 12:04')
    expect(two).toMatch(/Tudo junto.*3x/)
  })

  it('a tabela de faixas e o custo dos níveis ficam recolhidos', () => {
    const html = render({ group: { percent: 150, eligible: 5 } })
    expect(html.match(/<details/g)).toHaveLength(2)
    expect(html).not.toMatch(/<details[^>]* open/)
    expect(html.indexOf('20 ou mais pessoas')).toBeGreaterThan(html.indexOf('<details'))
    expect(html).toContain('aria-current="true"')
  })
})

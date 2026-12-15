import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CS2AccountView } from '../api/cs2'
import { CS2ContaPanel } from './CS2ContaPanel'

const view: CS2AccountView = { enabled: true, linked: false, nickname: '' }
const noop = (): void => {}

const render = (over: Partial<CS2AccountView> = {}, error: string | null = null): string =>
  renderToStaticMarkup(
    <CS2ContaPanel
      view={{ ...view, ...over }}
      busy={false}
      error={error}
      onSave={noop}
      onUnlink={noop}
    />
  )

describe('CS2ContaPanel', () => {
  it('explica que só valem partidas da FACEIT e pede o nickname', () => {
    const html = render()
    expect(html).toContain('Counter-Strike 2')
    expect(html).toContain(
      'Informe seu nickname da FACEIT para o resultado dos palpites sair sozinho no CS2. Só valem partidas jogadas na FACEIT; o resultado sai alguns minutos depois que a partida acaba.'
    )
    expect(html).toContain('Nickname da FACEIT')
    expect(html).not.toContain('Desvincular')
  })

  it('vinculada: mostra a conta e oferece desvincular', () => {
    const html = render({ linked: true, nickname: 's1mple' })
    expect(html).toContain('s1mple')
    expect(html).toContain('value="s1mple"')
    expect(html).toContain('Desvincular')
  })

  it('erro em role=alert', () => {
    expect(render({}, 'A FACEIT não achou esse nickname.')).toMatch(
      /role="alert"[^>]*>A FACEIT não achou esse nickname\./
    )
  })
})

import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { RiotAccountView } from '../api/riot'
import { ContasDeJogoPanel, RIOT_NOTICE } from './ContasDeJogoSection'

const view: RiotAccountView = {
  enabled: true,
  linked: false,
  riot_id: '',
  platform: 'br1',
  platforms: ['br1', 'la1', 'euw1']
}

const noop = (): void => {}

const render = (over: Partial<RiotAccountView> = {}, error: string | null = null): string =>
  renderToStaticMarkup(
    <ContasDeJogoPanel
      view={{ ...view, ...over }}
      busy={false}
      error={error}
      onSave={noop}
      onUnlink={noop}
    />
  )

describe('ContasDeJogoPanel', () => {
  it('explica, pede o Riot ID e a região, e mostra o aviso da Riot', () => {
    const html = render()
    expect(html).toContain(
      'Informe seu Riot ID para o resultado dos palpites sair sozinho no League of Legends.'
    )
    expect(html).toContain('Riot ID (nome#tag)')
    expect(html).toContain('Região')
    expect(html).toContain('Brasil (BR)')
    expect(html).toContain('Europa Oeste (EUW)')
    expect(html).toMatch(/<option[^>]*value="br1"[^>]*selected=""/)
    expect(html).toContain('Salvar')
    expect(html).not.toContain('Desvincular')
    expect(html).toContain(RIOT_NOTICE)
  })

  it('o aviso da Riot é o texto exigido, inteiro', () => {
    expect(RIOT_NOTICE).toBe(
      'A Salinha não é endossada pela Riot Games e não reflete as opiniões da Riot Games nem de ninguém oficialmente envolvido na produção ou no gerenciamento das propriedades da Riot Games. Riot Games e todas as propriedades associadas são marcas comerciais ou marcas registradas da Riot Games, Inc.'
    )
  })

  it('vinculada: mostra a conta e a região e oferece desvincular', () => {
    const html = render({ linked: true, riot_id: 'Mugis#BR1', platform: 'la1' })
    expect(html).toContain('Mugis#BR1')
    expect(html).toContain('value="Mugis#BR1"')
    expect(html).toMatch(/<option[^>]*value="la1"[^>]*selected=""/)
    expect(html).toContain('Desvincular')
  })

  it('erro em role=alert', () => {
    expect(render({}, 'Não achamos esse Riot ID nessa região.')).toMatch(
      /role="alert"[^>]*>Não achamos esse Riot ID nessa região\./
    )
  })
})

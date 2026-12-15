import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { DotaAccountView } from '../api/dota'
import { DotaContaPanel } from './DotaContaPanel'

const view: DotaAccountView = { enabled: true, linked: false, account_id: 0, name: '' }
const noop = (): void => {}

const render = (over: Partial<DotaAccountView> = {}, error: string | null = null): string =>
  renderToStaticMarkup(
    <DotaContaPanel
      view={{ ...view, ...over }}
      busy={false}
      error={error}
      onSave={noop}
      onUnlink={noop}
    />
  )

describe('DotaContaPanel', () => {
  it('explica, pede o Friend ID e avisa dos dados públicos de partida', () => {
    const html = render()
    expect(html).toContain('Dota 2')
    expect(html).toContain(
      'Informe seu Friend ID do Dota (ou o SteamID64) para o resultado dos palpites sair sozinho no Dota 2. O resultado vem da OpenDota alguns minutos depois que a partida acaba.'
    )
    expect(html).toContain(
      'No Dota 2, ligue “Expor dados públicos de partida” nas configurações do jogo. Sem isso, suas partidas não aparecem e o palpite é cancelado (os pontos voltam).'
    )
    expect(html).toContain('Friend ID ou SteamID64')
    expect(html).toContain('Salvar')
    expect(html).not.toContain('Desvincular')
  })

  it('vinculada: mostra a conta e oferece desvincular', () => {
    const html = render({ linked: true, account_id: 86745912, name: 'Tenacious' })
    expect(html).toContain('Tenacious')
    expect(html).toContain('ID 86745912')
    expect(html).toContain('value="86745912"')
    expect(html).toContain('Desvincular')
  })

  it('erro em role=alert', () => {
    expect(render({}, 'A OpenDota não achou essa conta.')).toMatch(
      /role="alert"[^>]*>A OpenDota não achou essa conta\./
    )
  })
})

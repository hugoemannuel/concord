import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SalinhasEmJogoView } from './SalinhasEmJogoSection'

const render = (enabled: boolean | null): string =>
  renderToStaticMarkup(<SalinhasEmJogoView enabled={enabled} saving={false} onChange={() => {}} />)

describe('SalinhasEmJogoView', () => {
  it('ligado: switch marcado e o que acontece com quem vem de fora', () => {
    const html = render(true)
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/)
    expect(html).toContain('entra como convidado só na call da partida')
  })

  it('desligado: o aviso de que as partidas saem do painel', () => {
    const html = render(false)
    expect(html).toMatch(/aria-checked="false"/)
    expect(html).toContain('Fora de Salinhas em Jogo.')
  })

  it('ligado: escolhe o canal dos convites', () => {
    const html = renderToStaticMarkup(
      <SalinhasEmJogoView
        enabled
        saving={false}
        onChange={() => {}}
        inviteChannel={{ value: 'g', channels: [{ id: 'g', name: 'geral' }], onChange: () => {} }}
      />
    )
    expect(html).toContain('Canal dos convites')
    expect(html).toContain('# geral')
  })

  it('carregando: switch travado', () => {
    expect(render(null)).toContain('disabled')
  })
})

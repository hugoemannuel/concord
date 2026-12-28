import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import AvisoCard from './AvisoCard'

const render = (over: Partial<Parameters<typeof AvisoCard>[0]> = {}): string =>
  renderToStaticMarkup(
    <AvisoCard titleId="t" title="Manutenção hoje" text={'Linha 1\nLinha 2'} imageSrc="" buttonLabel="" onClose={() => {}} onAction={() => {}} {...over} />
  )

describe('AvisoCard', () => {
  it('título, texto com as quebras de linha e só o Entendi', () => {
    const html = render()
    expect(html).toContain('id="t"')
    expect(html).toContain('Manutenção hoje')
    expect(html).toContain('whitespace-pre-line')
    expect(html).toContain('Entendi')
    expect(html).not.toContain('<img')
    expect(html.match(/<button/g)).toHaveLength(1)
  })

  it('com imagem e botão', () => {
    const html = render({ imageSrc: 'https://x/api/avisos/imagens/1', buttonLabel: 'Ver o rank' })
    expect(html).toContain('src="https://x/api/avisos/imagens/1"')
    expect(html).toContain('Ver o rank')
    expect(html.match(/<button/g)).toHaveLength(2)
  })

  it('o texto não vira HTML', () => {
    expect(render({ text: '<b>oi</b>' })).toContain('&lt;b&gt;oi')
  })

  it('mostra o selo discreto quando informado', () => {
    expect(render({ badge: 'Aviso da equipe' })).toContain('Aviso da equipe')
    expect(render({ badge: null })).not.toContain('Aviso da equipe')
  })
})

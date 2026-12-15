import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { NatalOptionsView } from './NatalOptions'

const noop = (): void => {}
const render = (props: Partial<Parameters<typeof NatalOptionsView>[0]> = {}): string =>
  renderToStaticMarkup(
    <NatalOptionsView seasonal snow sounds onSnow={noop} onSounds={noop} onRestore={noop} {...props} />
  )

describe('opções do tema de Natal na Aparência', () => {
  it('mostra os interruptores da neve e dos sons, com os textos aprovados', () => {
    const html = render()
    expect(html).toContain('Tema de Natal')
    expect(html).toContain('Neve caindo')
    expect(html).toContain('Flocos de neve por cima do app.')
    expect(html).toContain('Sons de Natal')
    expect(html).toContain(
      'Troca os sons padrão por sinos e guizos. Quem escolheu outro pacote ou som próprio continua com o seu.'
    )
    expect(html.match(/role="switch"/g)).toHaveLength(2)
  })

  it('os interruptores mostram o que está ligado', () => {
    expect(render({ snow: true, sounds: false }).match(/aria-checked="true"/g)).toHaveLength(1)
    expect(render({ snow: false, sounds: false })).not.toContain('aria-checked="true"')
  })

  it('ligado pela temporada: avisa que sai em 6 de janeiro e oferece voltar para o tema da pessoa', () => {
    const html = render({ seasonal: true })
    expect(html).toContain('Ligado automaticamente até 6 de janeiro. Depois disso, seu tema de antes volta sozinho.')
    expect(html).toContain('Voltar para o meu tema')
  })

  it('escolhido à mão: sem aviso de temporada nem botão de voltar', () => {
    const html = render({ seasonal: false })
    expect(html).not.toContain('6 de janeiro')
    expect(html).not.toContain('Voltar para o meu tema')
    expect(html).toContain('Neve caindo')
  })
})

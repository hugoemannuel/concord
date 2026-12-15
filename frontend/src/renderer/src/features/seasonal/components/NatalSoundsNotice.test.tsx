import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { NatalSoundsNoticeView } from './NatalSoundsNotice'

const render = (props: Partial<Parameters<typeof NatalSoundsNoticeView>[0]> = {}): string =>
  renderToStaticMarkup(<NatalSoundsNoticeView natal defaultPack sounds onSounds={() => {}} {...props} />)

describe('aviso dos sons de Natal em Notificações', () => {
  it('no pacote padrão com o tema de Natal: explica o que está tocando e deixa desligar ali mesmo', () => {
    const html = render()
    expect(html).toContain('Com o tema de Natal, o pacote Padrão Salinha toca os sons natalinos.')
    expect(html).toContain('Sons de Natal')
    expect(html).toContain('aria-checked="true"')
  })

  it('com os sons de Natal desligados: some a explicação, fica o interruptor para religar', () => {
    const html = render({ sounds: false })
    expect(html).not.toContain('toca os sons natalinos')
    expect(html).toContain('Sons de Natal')
    expect(html).toContain('aria-checked="false"')
  })

  it('fora do tema de Natal, ou em outro pacote, não aparece', () => {
    expect(render({ natal: false })).toBe('')
    expect(render({ defaultPack: false })).toBe('')
  })
})

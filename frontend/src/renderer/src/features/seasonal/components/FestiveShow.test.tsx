import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O som do estouro puxa o store da call (WebAudio); aqui só interessa o que aparece.
vi.mock('../store/giftSound', () => ({ playGiftPop: vi.fn() }))

import { burstParticles } from '../lib/fireworks'
import { EMPTY_SHOW, type ShowState } from '../lib/festiveShow'
import { popAt } from '../lib/giftPop'
import { FestiveShowView } from './FestiveShow'

const noop = (): void => {}
const render = (show: Partial<ShowState>): string =>
  renderToStaticMarkup(
    <FestiveShowView
      show={{ ...EMPTY_SHOW, ...show }}
      onFlyEnd={noop}
      onLand={noop}
      onPop={noop}
      onBurstEnd={noop}
    />
  )
const pass = { fromLeft: true, top: 20, rise: -4, scale: 0.9, duration: 11 }
const gift = { id: 3, art: 2, left: 40, size: 46, duration: 10, delay: 1, sway: 12, spin: -8 }

describe('trenó, presentes e fogos na tela', () => {
  it('sem nada em cena não desenha nada', () => {
    expect(render({})).toBe('')
  })

  it('a camada não recebe clique nem entra no leitor de tela', () => {
    const html = render({ pass })
    // (O React põe um <link rel="preload"> da imagem antes; a camada é o primeiro <div>.)
    expect(html).toMatch(/<div aria-hidden="true"[^>]*class="natal-show pointer-events-none/)
    expect(html.indexOf('<div')).toBe(html.indexOf('<div aria-hidden="true"'))
    expect(html).not.toMatch(/<(button|a|input)\b/)
    expect(html).not.toContain('tabindex')
  })

  it('o trenó entra pelo lado sorteado, na altura sorteada, com imagem só de enfeite', () => {
    const ltr = render({ pass })
    expect(ltr).toContain('data-dir="ltr"')
    expect(ltr).toContain('--top:20%')
    expect(ltr).toContain('--rise:-4vh')
    expect(ltr).toContain('--dur:11s')
    expect(ltr).toMatch(/<img[^>]*alt=""/)
    expect(render({ pass: { ...pass, fromLeft: false } })).toContain('data-dir="rtl"')
  })

  it('o presente é a única coisa clicável, e é pequeno', () => {
    const html = render({ gifts: [gift] })
    expect(html.match(/pointer-events-auto/g)).toHaveLength(1)
    expect(html).toContain('natal-gift')
    expect(html).toContain('--left:40%')
    expect(html).toContain('--size:46px')
    expect(html).toContain('--delay:1s')
    expect(html).toMatch(/<img[^>]*alt=""/)
  })

  it('os fogos saem do ponto do clique, com todas as faíscas daquele presente', () => {
    const html = render({ bursts: [{ id: 3, x: 300, y: 180 }] })
    expect(html).toContain('left:300px')
    expect(html).toContain('top:180px')
    expect(html.match(/class="natal-spark /g)).toHaveLength(burstParticles(3).length)
  })

  it('com a janela sem foco o que já está em cena termina sozinho: nada fica congelado na tela', () => {
    expect(render({ pass, gifts: [gift] })).not.toContain('data-paused')
  })

  it('clicar num presente estoura no centro dele e não tira o foco de onde a pessoa estava digitando', () => {
    const onPop = vi.fn()
    const preventDefault = vi.fn()
    const box = { left: 100, top: 200, width: 46, height: 46 }
    popAt(7, onPop)({ preventDefault, currentTarget: { getBoundingClientRect: () => box } })
    expect(preventDefault).toHaveBeenCalledTimes(1)
    expect(onPop).toHaveBeenCalledWith(7, 123, 223)
  })
})

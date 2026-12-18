import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O som do estouro puxa o store da call (WebAudio); aqui só interessa o que aparece.
vi.mock('../store/giftSound', () => ({ playGiftPop: vi.fn() }))
// A leva e a contagem vêm do servidor; aqui só interessa o que aparece.
vi.mock('../store/natalGiftsStore', () => ({ requestWavePlan: vi.fn(), catchServerGift: vi.fn() }))

import { burstParticles } from '../lib/fireworks'
import { EMPTY_SHOW, type ShowState } from '../lib/festiveShow'
import type { Gift } from '../lib/giftDrop'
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
const pass = { fromLeft: true, top: 20, rise: -4, scale: 0.9, duration: 11, golden: false }
const gift: Gift = { id: 3, kind: 'comum', art: 2, left: 40, size: 46, duration: 10, delay: 1, sway: 12, spin: -8 }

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
    const html = render({ bursts: [{ id: 3, x: 300, y: 180, kind: 'comum' }] })
    expect(html).toContain('left:300px')
    expect(html).toContain('top:180px')
    expect(html.match(/class="natal-spark /g)).toHaveLength(burstParticles(3).length)
  })

  it('o presente comum cai sem brilho; o raro tem a arte dele, aura e brilhos, e continua sendo o único alvo do clique', () => {
    const comum = render({ gifts: [gift] })
    expect(comum).toContain('data-kind="comum"')
    expect(comum).not.toContain('natal-gift-aura')
    const raro = render({ gifts: [{ ...gift, kind: 'raro', size: 60 }] })
    expect(raro).toContain('data-kind="raro"')
    expect(raro).toContain('natal-gift-aura')
    expect(raro).toMatch(/<img[^>]*raro-presente/)
    expect(raro.match(/class="natal-twinkle /g)).toHaveLength(4)
    expect(raro.match(/pointer-events-auto/g)).toHaveLength(1)
  })

  it('o dourado tem a arte dourada e sai da altura do trenó, não do topo', () => {
    const html = render({ gifts: [{ ...gift, kind: 'dourado', fromTop: 26 }] })
    expect(html).toContain('data-kind="dourado"')
    expect(html).toMatch(/<img[^>]*dourado-presente/)
    expect(html).toContain('--from:26vh')
    expect(render({ gifts: [gift] })).not.toContain('--from')
  })

  it('o Papai Noel dourado usa a arte dourada, com halo; o comum não', () => {
    const golden = render({ pass: { ...pass, golden: true } })
    expect(golden).toContain('data-golden="true"')
    expect(golden).toMatch(/<img[^>]*treno-dourado/)
    expect(golden).toContain('natal-sleigh-halo')
    const common = render({ pass })
    expect(common).not.toContain('data-golden')
    expect(common).not.toContain('natal-sleigh-halo')
    expect(common).not.toMatch(/<img[^>]*treno-dourado/)
  })

  it('quanto mais raro, maior o estouro: mais faíscas, o anel e, no dourado, o clarão', () => {
    const comum = render({ bursts: [{ id: 3, x: 1, y: 2, kind: 'comum' }] })
    const raro = render({ bursts: [{ id: 3, x: 1, y: 2, kind: 'raro' }] })
    const dourado = render({ bursts: [{ id: 3, x: 1, y: 2, kind: 'dourado' }] })
    expect(raro.match(/class="natal-spark /g)).toHaveLength(burstParticles(3, 'raro').length)
    expect(dourado.match(/class="natal-spark /g)).toHaveLength(burstParticles(3, 'dourado').length)
    expect(comum).not.toContain('natal-ring')
    expect(raro).toContain('natal-ring')
    expect(raro).not.toContain('natal-gold-flash')
    expect(dourado).toContain('natal-gold-flash')
    // O estouro fica em cena o tempo das faíscas e mais a folga do número.
    expect(comum).toContain('--burst:2000ms')
    expect(dourado).toContain('--burst:3700ms')
  })

  it('o número só aparece quando o servidor diz quanto valeu', () => {
    expect(render({ bursts: [{ id: 3, x: 1, y: 2, kind: 'raro' }] })).not.toContain('natal-gain')
    const html = render({ bursts: [{ id: 3, x: 1, y: 2, kind: 'raro', gained: 3 }] })
    expect(html).toMatch(/class="natal-gain[^"]*"[^>]*>\+(<!-- -->)?3</)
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

import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  call: {
    screenShareQuality: { resolution: '1080p', frameRate: 60 } as unknown,
    pendingScreenQuality: null as unknown,
    updateScreenQuality: vi.fn()
  },
  adapt: null as string | null
}))
vi.mock('../store/callStore', () => ({
  useCallStore: (sel: (s: typeof h.call) => unknown) => sel(h.call)
}))
vi.mock('../store/screenAdaptStore', () => ({ useScreenAdaptStore: () => h.adapt }))
vi.mock('../lib/screenAdaptNotice', () => ({ adaptStatusText: () => null }))
vi.mock('./ScreenQualityControls', () => ({
  default: ({ value }: { value: unknown }) => <u data-quality={JSON.stringify(value)} />
}))

import { renderToStaticMarkup } from 'react-dom/server'
import LiveOptionsCard from './LiveOptionsCard'

const html = (): string =>
  renderToStaticMarkup(<LiveOptionsCard onSwitch={vi.fn()} onStop={vi.fn()} />)

beforeEach(() => {
  h.call.pendingScreenQuality = null
  h.adapt = null
})

describe('LiveOptionsCard', () => {
  it('troca primeiro (é quem recebe o foco), parar depois, e a qualidade no mesmo cartão', () => {
    const card = html()
    expect(card).toMatch(/role="dialog"[^>]*aria-label="Opções da transmissão"/)
    const order = ['Trocar tela ou janela', 'Parar transmissão', 'Qualidade da transmissão']
    const at = order.map((text) => card.indexOf(text))
    expect(at.every((i) => i > -1)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(card).toContain('Não interrompe quem está assistindo.')
    expect(card).toContain('1080p')
  })

  it('aplicando outra qualidade: mostra a escolhida e avisa', () => {
    h.call.pendingScreenQuality = { resolution: '720p', frameRate: 30 }
    const card = html()
    expect(card).toContain('aria-busy="true"')
    expect(card).toContain('Aplicando…')
    expect(card).toContain('720p')
  })

  it('a qualidade baixou sozinha: diz por quê', () => {
    h.adapt = 'Saindo em 720p'
    expect(html()).toMatch(/role="status"[^>]*>Saindo em 720p/)
  })
})

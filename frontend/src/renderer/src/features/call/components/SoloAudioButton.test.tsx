import { beforeEach, describe, expect, it, vi } from 'vitest'

const solo = { soloId: null as string | null, toggle: vi.fn() }
vi.mock('../store/liveSoloStore', () => ({
  useLiveSoloStore: (select: (s: typeof solo) => unknown) => select(solo)
}))

import { renderToStaticMarkup } from 'react-dom/server'
import { SoloAudioButton, SoloAudioChip } from './SoloAudioButton'

describe('SoloAudioButton', () => {
  beforeEach(() => {
    solo.soloId = null
    solo.toggle.mockReset()
  })

  it('desligado: oferece ouvir só esta live', () => {
    const html = renderToStaticMarkup(<SoloAudioButton userId="ana" />)
    expect(html).toContain('aria-label="Ouvir só esta live"')
    expect(html).toContain('aria-pressed="false"')
  })

  it('ligado: oferece voltar a ouvir todas', () => {
    solo.soloId = 'ana'
    const html = renderToStaticMarkup(<SoloAudioButton userId="ana" />)
    expect(html).toContain('aria-label="Voltar a ouvir todas"')
    expect(html).toContain('aria-pressed="true"')
  })

  it('o clique alterna o solo dessa live sem chegar no tile', () => {
    const stopPropagation = vi.fn()
    // O store está simulado: dá para chamar o componente e pegar o botão.
    const el = SoloAudioButton({ userId: 'ana' })
    el.props.onClick({ stopPropagation })
    expect(solo.toggle).toHaveBeenCalledWith('ana')
    expect(stopPropagation).toHaveBeenCalled()
  })
})

describe('SoloAudioChip', () => {
  beforeEach(() => {
    solo.soloId = null
  })

  it('aparece só na live em "só esta"', () => {
    expect(renderToStaticMarkup(<SoloAudioChip userId="ana" />)).toBe('')
    solo.soloId = 'ana'
    expect(renderToStaticMarkup(<SoloAudioChip userId="ana" />)).toContain('Só esta')
    expect(renderToStaticMarkup(<SoloAudioChip userId="bia" />)).toBe('')
  })
})

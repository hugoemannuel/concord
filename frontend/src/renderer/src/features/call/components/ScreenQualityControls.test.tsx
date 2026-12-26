import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { screenEngine } from '../lib/nativeLiveChoice'

const HEVC = { codec: 'h265' as const, hardware: true, maxWidth: 8192, maxHeight: 8192, maxFps: 60 }
const WINDOWS = { available: true, auto: true, picker: true, encoders: [HEVC] }
const CHROMIUM = screenEngine({ availability: null, failed: false }, null)
const NATIVE = screenEngine({ availability: WINDOWS, failed: false }, null)
const engine = vi.hoisted(() => ({ use: vi.fn() }))
vi.mock('../hooks/useScreenEngine', () => ({ useScreenEngine: engine.use }))
engine.use.mockReturnValue(CHROMIUM)

import ScreenQualityControls from './ScreenQualityControls'
import { ScreenSimulcastOption } from './ScreenSimulcastToggle'

const value = { resolution: '1080p', frameRate: 60 } as const

describe('ScreenQualityControls', () => {
  it('resolução e fps escolhidos aparecem pressionados', () => {
    const html = renderToStaticMarkup(<ScreenQualityControls value={value} onChange={() => {}} />)
    expect(html).toMatch(/aria-pressed="true"[^>]*>1080p</)
    expect(html).toMatch(/aria-pressed="true"[^>]*>60 FPS</)
    expect(html).toContain('Fonte mantém a resolução original, até 1440p')
  })

  // Pedido do dono: o app usa sempre o melhor da placa, sem perguntar.
  it('não pede codec nem motor, no seletor e no painel da chamada', () => {
    for (const profile of [CHROMIUM, NATIVE])
      for (const compact of [false, true]) {
        engine.use.mockReturnValueOnce(profile)
        const html = renderToStaticMarkup(
          <ScreenQualityControls compact={compact} value={value} onChange={() => {}} />
        )
        expect(html).not.toMatch(/Avançado|Codec|H\.26|VP8|AV1|alta qualidade|beta/)
      }
  })

  it('a borda amarela só é opção na captura do Chromium', () => {
    const border = 'Ocultar borda amarela ao transmitir'
    const getHideBorder = (): Promise<unknown> => new Promise(() => {})
    vi.stubGlobal('window', { api: { platform: 'win32', screenShare: { getHideBorder } } })
    const html = (): string =>
      renderToStaticMarkup(<ScreenQualityControls value={value} onChange={() => {}} />)
    expect(html()).toContain(border)
    engine.use.mockReturnValueOnce(NATIVE)
    expect(html()).not.toContain(border)
    vi.unstubAllGlobals()
  })
})

describe('ScreenQualityControls no motor nativo', () => {
  afterEach(() => void engine.use.mockReturnValue(CHROMIUM))
  const render = (resolution: '1440p' | 'source', compact = false): string =>
    renderToStaticMarkup(
      <ScreenQualityControls
        compact={compact}
        value={{ resolution, frameRate: 60 }}
        onChange={() => {}}
      />
    )

  it('tem 1440p, e a Fonte vai até 4K', () => {
    engine.use.mockReturnValue(NATIVE)
    expect(render('1440p')).toMatch(/aria-pressed="true"[^>]*>1440p</)
    expect(render('source')).toContain('Fonte mantém a resolução original, até 4K.')
  })

  it('1440p escolhido e o motor de fora: vale a Fonte', () => {
    const html = render('1440p')
    expect(html).not.toContain('>1440p<')
    expect(html).toMatch(/aria-pressed="true"[^>]*>Fonte</)
  })

  it('sem placa: 60 FPS só onde o processador acompanha', () => {
    const cpu = {
      codec: 'vp9' as const,
      hardware: false,
      maxWidth: 1920,
      maxHeight: 1080,
      maxFps: 30
    }
    const availability = { ...WINDOWS, encoders: [cpu] }
    engine.use.mockReturnValue(screenEngine({ availability, failed: false }, null))
    expect(render('source')).toMatch(/aria-pressed="false"[^>]*disabled=""[^>]*>60 FPS</)
    expect(render('source')).toMatch(/aria-pressed="true"[^>]*>30 FPS</)
    const hd = renderToStaticMarkup(
      <ScreenQualityControls value={{ resolution: '720p', frameRate: 60 }} onChange={() => {}} />
    )
    expect(hd).toMatch(/aria-pressed="true"[^>]*>60 FPS</)
  })

  it('na chamada, o motor é o da live no ar', () => {
    render('source', true)
    expect(engine.use).toHaveBeenLastCalledWith(true)
  })
})

describe('ScreenSimulcastOption', () => {
  it('Automático por padrão no seletor, com a explicação da placa de vídeo', () => {
    const html = renderToStaticMarkup(<ScreenQualityControls value={value} onChange={() => {}} />)
    expect(html).toContain('Enviar também em 720p para quem tem internet fraca')
    expect(html).toMatch(
      /aria-pressed="true"[^>]*>Automático<\/button><button[^>]*aria-pressed="false"[^>]*>Ligada</
    )
    expect(html).toContain('Automático liga quando a sua placa de vídeo aguenta')
    expect(html).toContain('mais pesada para o seu PC')
  })

  it('Desligada escolhida; durante a live avisa que vale na próxima transmissão', () => {
    const html = renderToStaticMarkup(
      <ScreenSimulcastOption value="off" onChange={() => {}} compact />
    )
    expect(html).toMatch(/aria-pressed="true"[^>]*>Desligada</)
    expect(html).toMatch(/aria-pressed="false"[^>]*>Automático</)
    expect(html).toContain('Vale a partir da próxima transmissão.')
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { screenEngine } from '../lib/nativeLiveChoice'

const HEVC = { codec: 'h265' as const, hardware: true, maxWidth: 8192, maxHeight: 8192, maxFps: 60 }
const WINDOWS = { available: true, auto: true, picker: true, encoders: [HEVC] }
const CHROMIUM = screenEngine({ pref: null, availability: null, failed: false }, 'auto', null)
const NATIVE = screenEngine({ pref: null, availability: WINDOWS, failed: false }, 'auto', null)
const engine = vi.hoisted(() => ({ use: vi.fn() }))
vi.mock('../hooks/useScreenEngine', () => ({ useScreenEngine: engine.use }))
engine.use.mockReturnValue(CHROMIUM)

import ScreenQualityControls from './ScreenQualityControls'
import { ScreenCodecOptions } from './ScreenCodecControl'
import { ScreenSimulcastOption } from './ScreenSimulcastToggle'

const value = { resolution: '1080p', frameRate: 60 } as const

describe('ScreenQualityControls', () => {
  it('resolução e fps escolhidos aparecem pressionados', () => {
    const html = renderToStaticMarkup(<ScreenQualityControls value={value} onChange={() => {}} />)
    expect(html).toMatch(/aria-pressed="true"[^>]*>1080p</)
    expect(html).toMatch(/aria-pressed="true"[^>]*>60 FPS</)
    expect(html).toContain('Fonte mantém a resolução original, até 1440p')
  })

  it('tem Avançado com o codec (Automático por padrão), também no painel da chamada', () => {
    for (const compact of [false, true]) {
      const html = renderToStaticMarkup(
        <ScreenQualityControls compact={compact} value={value} onChange={() => {}} />
      )
      expect(html).toContain('<summary')
      expect(html).toContain('Avançado')
      expect(html).toMatch(/aria-pressed="true"[^>]*>Automático</)
    }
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

  it('1440p escolhido e o motor desligado: vale a Fonte', () => {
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
    engine.use.mockReturnValue(
      screenEngine({ pref: null, availability, failed: false }, 'auto', null)
    )
    expect(render('source')).toMatch(/aria-pressed="false"[^>]*disabled=""[^>]*>60 FPS</)
    expect(render('source')).toMatch(/aria-pressed="true"[^>]*>30 FPS</)
    const hd = renderToStaticMarkup(
      <ScreenQualityControls value={{ resolution: '720p', frameRate: 60 }} onChange={() => {}} />
    )
    expect(hd).toMatch(/aria-pressed="true"[^>]*>60 FPS</)
  })

  it('os codecs são os que o helper codifica; na chamada, o motor é o da live no ar', () => {
    engine.use.mockReturnValue(NATIVE)
    expect(render('source', true)).toContain('AV1 e H.264: sua placa não codifica.')
    expect(engine.use).toHaveBeenLastCalledWith(true)
  })
})

describe('ScreenCodecOptions', () => {
  const placa = { av1: 'software', h265: 'hardware', h264: 'hardware', vp8: 'software' } as const

  it('VP8 escolhido; no modal explica a ordem do automático', () => {
    const html = renderToStaticMarkup(
      <ScreenCodecOptions value="vp8" support={null} onChange={() => {}} compact={false} />
    )
    expect(html).toMatch(/aria-pressed="true"[^>]*>VP8</)
    expect(html).toMatch(/aria-pressed="false"[^>]*>Automático</)
    expect(html).toContain(
      'Automático usa o melhor que a sua placa de vídeo codifica: AV1, depois H.265, depois H.264.'
    )
    for (const label of ['AV1', 'H\\.265', 'H\\.264'])
      expect(html).toMatch(new RegExp(`aria-pressed="false"[^>]*>${label}<`))
  })

  it('codec que a placa não codifica fica desabilitado, com a dica', () => {
    const html = renderToStaticMarkup(
      <ScreenCodecOptions value="auto" support={placa} onChange={() => {}} compact={false} />
    )
    expect(html).toMatch(/disabled=""[^>]*title="Sua placa não codifica"[^>]*>AV1</)
    expect(html).not.toMatch(/disabled=""[^>]*>H\.265</)
    expect(html).toContain('AV1: sua placa não codifica.')
  })

  it('H.264 só pelo processador continua disponível; AV1 e H.265 não', () => {
    const cpu = { av1: null, h265: null, h264: 'software', vp8: 'software' } as const
    const html = renderToStaticMarkup(
      <ScreenCodecOptions value="auto" support={cpu} onChange={() => {}} compact />
    )
    expect(html).toContain('AV1 e H.265: sua placa não codifica.')
    expect(html).not.toMatch(/disabled=""[^>]*>H\.264</)
  })

  it('durante a live avisa que vale na próxima transmissão', () => {
    const html = renderToStaticMarkup(
      <ScreenCodecOptions value="auto" support={null} onChange={() => {}} compact />
    )
    expect(html).toContain('Vale a partir da próxima transmissão.')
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

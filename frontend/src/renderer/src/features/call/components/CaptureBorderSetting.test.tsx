import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { CaptureBorderOption } from './CaptureBorderSetting'

describe('CaptureBorderSetting', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('mostra o rótulo, descrição e sem aviso quando salvo === ativo', () => {
    const html = renderToStaticMarkup(
      <CaptureBorderOption
        saved={false}
        active={false}
        compact={false}
        onChange={() => {}}
      />
    )
    expect(html).toContain('Ocultar borda amarela ao transmitir')
    expect(html).toContain('Usa a captura clássica do Windows')
    expect(html).not.toContain('Reinicie o Salinha')
  })

  it('mostra aviso de reinício pendente quando saved !== active', () => {
    const html = renderToStaticMarkup(
      <CaptureBorderOption
        saved={true}
        active={false}
        compact={true}
        onChange={() => {}}
      />
    )
    expect(html).toContain('Reinicie o Salinha para aplicar a alteração na captura de tela.')
  })

  it('só aparece no Windows desktop (win32 com screenShare.getHideBorder)', async () => {
    const { default: CaptureBorderSetting } = await import('./CaptureBorderSetting')
    vi.stubGlobal('window', { api: { platform: 'linux' } })
    expect(renderToStaticMarkup(<CaptureBorderSetting />)).toBe('')

    vi.stubGlobal('window', {
      api: {
        platform: 'win32',
        screenShare: { getHideBorder: async () => ({ saved: false, active: false }) }
      }
    })
    expect(renderToStaticMarkup(<CaptureBorderSetting />)).toContain(
      'Ocultar borda amarela ao transmitir'
    )
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { MediaChange } from '../../profile/lib/profileValidation'

vi.mock('../../settings/components/ImageCropModal', () => ({ default: () => null }))
import ServerIconPicker from './ServerIconPicker'

const SAVED = '/api/profile-media/11111111-1111-1111-1111-111111111111'
const NEW: MediaChange = {
  kind: 'set',
  file: new File(['x'], 'icone.png', { type: 'image/png' }),
  previewUrl: 'blob:novo',
  animated: false
}

const render = (value: MediaChange, currentUrl?: string, name = 'gamers'): string =>
  renderToStaticMarkup(
    <ServerIconPicker name={name} currentUrl={currentUrl} value={value} onChange={() => {}} />
  )

describe('ServerIconPicker', () => {
  it('servidor novo: a inicial do nome, sem botão de remover', () => {
    const html = render({ kind: 'keep' })
    expect(html).toContain('>G<')
    expect(html).not.toContain('Remover ícone')
    expect(render({ kind: 'keep' }, undefined, '  ')).toContain('>?<')
  })

  it('mostra o ícone salvo; o escolhido agora ganha dele', () => {
    expect(render({ kind: 'keep' }, SAVED)).toContain(SAVED)
    const html = render(NEW, SAVED)
    expect(html).toContain('src="blob:novo"')
    expect(html).not.toContain(SAVED)
    expect(html).toContain('Remover ícone')
  })

  it('removido volta para a inicial mesmo com ícone salvo', () => {
    const html = render({ kind: 'remove' }, SAVED)
    expect(html).toContain('>G<')
    expect(html).not.toContain(SAVED)
  })
})

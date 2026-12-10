import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('./WhatsNewModal', () => ({ default: () => <p>novidades</p> }))
vi.mock('./RequiredUpdateModal', () => ({ default: () => <p>obrigatoria</p> }))

import { renderToStaticMarkup } from 'react-dom/server'
import { GateModal } from './ReleaseGate'

const idle = <p>anuncio</p>

describe('vaga idle do ReleaseGate (anúncios e votação)', () => {
  it('com Novidades na tela, o anúncio não aparece', () => {
    const html = renderToStaticMarkup(
      <GateModal view={{ kind: 'whatsNew', current: '1.2.0', groups: [] }} onSeen={() => {}} idle={idle} />
    )
    expect(html).toContain('novidades')
    expect(html).not.toContain('anuncio')
  })

  it('com atualização obrigatória, o anúncio não aparece', () => {
    const html = renderToStaticMarkup(
      <GateModal view={{ kind: 'required', installed: '1.0.0', minVersion: '1.1.0' }} onSeen={() => {}} idle={idle} />
    )
    expect(html).toContain('obrigatoria')
    expect(html).not.toContain('anuncio')
  })

  it('sem modal de versão, o anúncio aparece', () => {
    const html = renderToStaticMarkup(<GateModal view={{ kind: 'none', current: '1.2.0' }} onSeen={() => {}} idle={idle} />)
    expect(html).toContain('anuncio')
  })
})

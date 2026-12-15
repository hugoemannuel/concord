import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ConductReasonForm from './ConductReasonForm'
import { emptyDraft, type ConductDraft } from '../lib/conductForm'

const noop = (): void => {}
const render = (draft: ConductDraft, otherReason = true, error: string | null = null): string =>
  renderToStaticMarkup(
    <ConductReasonForm draft={draft} onChange={noop} otherReason={otherReason} error={error} onError={noop} />
  )

describe('ConductReasonForm', () => {
  it('as duas escolhas, sem nenhuma marcada de início', () => {
    const html = render(emptyDraft())
    expect(html).toContain('Má conduta')
    expect(html).toContain('Outro motivo')
    expect(html).not.toContain('checked')
    expect(html).not.toContain('textarea')
  })
  it('má conduta pede o que aconteceu e as provas', () => {
    const html = render({ kind: 'conduct', reason: '', proofs: [] })
    expect(html).toContain('O que aconteceu')
    expect(html).toContain('required')
    expect(html).toContain('Adicionar prova')
    expect(html).toContain('0/4 imagens')
  })
  it('outro motivo no banimento: texto opcional e sem provas', () => {
    const html = render({ kind: 'other', reason: '', proofs: [] })
    expect(html).toContain('Motivo (opcional)')
    expect(html).not.toContain('Adicionar prova')
  })
  it('outro motivo na expulsão: sem texto', () => {
    expect(render({ kind: 'other', reason: '', proofs: [] }, false)).not.toContain('textarea')
  })
  it('mostra o erro', () => {
    expect(render(emptyDraft(), true, 'Escolha o motivo.')).toContain('role="alert"')
  })
})

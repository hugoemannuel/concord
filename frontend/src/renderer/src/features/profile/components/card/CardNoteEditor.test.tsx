import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../settings/store/themeStore', () => ({
  useThemeStore: () => 'dark'
}))

import CardNoteEditor from './CardNoteEditor'

describe('CardNoteEditor', () => {
  it('no escopo global vazio mostra título "Nota", contador 0/128 e Salvar desabilitado', () => {
    const html = renderToStaticMarkup(
      <CardNoteEditor
        initialNote=""
        scope={{ kind: 'global' }}
        onSave={vi.fn(async () => true)}
        onClose={vi.fn()}
      />
    )
    expect(html).toContain('Nota')
    expect(html).toContain('0/128')
    expect(html).toContain('placeholder="No que você está pensando?"')
    expect(html).toContain('Salvar')
    expect(html).not.toContain('Limpar')
    expect(html).not.toContain('Usar nota global')
  })

  it('no escopo do servidor com sobrescrita mostra título, Limpar e Usar nota global', () => {
    const html = renderToStaticMarkup(
      <CardNoteEditor
        initialNote="daqui"
        scope={{ kind: 'server', serverId: 's1', hasOverride: true }}
        onSave={vi.fn(async () => true)}
        onResetToGlobal={vi.fn(async () => true)}
        onClose={vi.fn()}
      />
    )
    expect(html).toContain('Nota neste servidor')
    expect(html).toContain('5/128')
    expect(html).toContain('Limpar')
    expect(html).toContain('Usar nota global')
    expect(html).toContain('aria-label="Cancelar"')
  })

  it('no meu cartão dá para adicionar música; sem as ações, nada', () => {
    const base = { initialNote: '', scope: { kind: 'global' as const }, onSave: vi.fn(async () => true), onClose: vi.fn() }
    const actions = { onPick: vi.fn(), onRemove: vi.fn(async () => {}) }
    expect(renderToStaticMarkup(<CardNoteEditor {...base} musicActions={actions} />)).toContain('Adicionar música')
    expect(renderToStaticMarkup(<CardNoteEditor {...base} />)).not.toContain('Adicionar música')
  })

  it('mostra erro quando a nota inicial excede 128 caracteres', () => {
    const html = renderToStaticMarkup(
      <CardNoteEditor
        initialNote={'a'.repeat(129)}
        scope={{ kind: 'global' }}
        onSave={vi.fn(async () => true)}
        onClose={vi.fn()}
      />
    )
    expect(html).toContain('129/128')
    expect(html).toContain('Até 128 caracteres.')
  })
})

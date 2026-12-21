import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import AgeBadge from './AgeBadge'
import { AgeGateNotice } from './AgeGateScreen'
import { AgeGateSettingsView } from './AgeGateSettings'

const noop = (): void => {}

describe('AgeGateNotice', () => {
  const render = (view: 'ask' | 'underage' | 'waiting', busy = false): string =>
    renderToStaticMarkup(
      <AgeGateNotice view={view} reason="motivo da recusa" busy={busy} onBack={noop} onConfirm={noop} />
    )

  it('pergunta com voltar e confirmar', () => {
    const html = render('ask')
    expect(html).toContain('Este canal é para maiores de 18 anos')
    expect(html).toContain('Voltar')
    expect(html).toContain('Tenho 18 anos ou mais')
    expect(html).not.toContain('motivo da recusa')
  })

  it.each(['underage', 'waiting'] as const)('%s: diz o motivo e só deixa voltar', (view) => {
    const html = render(view)
    expect(html).toContain('motivo da recusa')
    expect(html).toContain('Voltar')
    expect(html).not.toContain('Tenho 18 anos ou mais')
  })

  it('confirmando: o botão trava', () => {
    expect(render('ask', true)).toContain('aria-busy="true"')
  })
})

describe('AgeGateSettingsView', () => {
  const render = (state: Parameters<typeof AgeGateSettingsView>[0]['state']): string =>
    renderToStaticMarkup(<AgeGateSettingsView state={state} saving={false} onUndo={noop} />)

  it('só dá para desfazer o que foi confirmado', () => {
    expect(render({ status: 'confirmed' })).toContain('Desfazer')
    expect(render({ status: 'none' })).not.toContain('>Desfazer<')
    expect(render({ status: 'none' })).toContain('ainda não confirmou')
    expect(render({ status: 'underage' })).toContain('menos de 18 anos')
    expect(render(null)).toContain('Não foi possível carregar')
  })
})

it('o selo diz 18+ com a explicação na dica', () => {
  const html = renderToStaticMarkup(<AgeBadge />)
  expect(html).toContain('>18+<')
  expect(html).toContain('title="Canal para maiores de 18 anos"')
})

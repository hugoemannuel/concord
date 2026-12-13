import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PurgeForm, { type PurgeFormProps } from './PurgeForm'
import PurgeProgressView from './PurgeProgressView'
import PurgeTargetPicker from './PurgeTargetPicker'

const props = (over: Partial<PurgeFormProps> = {}): PurgeFormProps => ({
  state: { scope: { where: 'all', since: 'all' }, password: '', confirmed: false, count: 312 },
  targets: { servers: [], dms: [] },
  busy: false,
  error: null,
  onChange: vi.fn(),
  onSubmit: vi.fn(),
  onCancel: vi.fn(),
  ...over
})

describe('PurgeForm', () => {
  it('mostra a contagem e o botão desligado sem senha', () => {
    const html = renderToStaticMarkup(<PurgeForm {...props()} />)
    expect(html).toContain('312 mensagens')
    expect(html).toContain('serão apagadas, com os anexos.')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Apagar 312 mensagens/)
    expect(html).toContain('aria-pressed="true"')
  })

  it('contagem zero', () => {
    const html = renderToStaticMarkup(<PurgeForm {...props({ state: { ...props().state, count: 0 } })} />)
    expect(html).toContain('Nenhuma mensagem sua nesse alcance.')
  })

  it('pronto para enviar e com erro', () => {
    const state = { ...props().state, password: 'x', confirmed: true }
    const html = renderToStaticMarkup(<PurgeForm {...props({ state, error: 'Senha incorreta.' })} />)
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>.*Apagar 312/)
    expect(html).toContain('Senha incorreta.')
  })
})

describe('PurgeTargetPicker', () => {
  it('lista com a marca de quem saiu', () => {
    const html = renderToStaticMarkup(
      <PurgeTargetPicker
        label="Servidor"
        targets={[
          { id: 's1', name: 'Salinha', icon_url: null },
          { id: 's2', name: 'Antigo', icon_url: null, left: true }
        ]}
        selected="s1"
        onSelect={vi.fn()}
      />
    )
    expect(html).toContain('Antigo · você saiu')
    expect(html).toMatch(/aria-pressed="true"[^>]*>Salinha/)
  })
})

describe('PurgeProgressView', () => {
  it('com e sem o total', () => {
    expect(renderToStaticMarkup(<PurgeProgressView progress={{ remaining: 192, total: 312 }} onClose={vi.fn()} />)).toContain(
      '120 de 312'
    )
    const html = renderToStaticMarkup(<PurgeProgressView progress={{ remaining: 50 }} onClose={vi.fn()} />)
    expect(html).toContain('faltam 50')
    expect(html).toContain('Apagando suas mensagens…')
    expect(html).toContain('Pode levar alguns minutos; dá para fechar esta janela.')
  })
})

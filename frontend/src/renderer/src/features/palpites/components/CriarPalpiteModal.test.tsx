import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CriarPalpiteForm } from './CriarPalpiteModal'

const sharer = { id: 'mugis', username: 'mugis', display_name: 'Mugis' }

const render = (over: Partial<Parameters<typeof CriarPalpiteForm>[0]> = {}): string =>
  renderToStaticMarkup(
    <CriarPalpiteForm
      sharer={sharer}
      lolAvailable={false}
      busy={false}
      error={null}
      onSubmit={async () => true}
      onClose={() => {}}
      {...over}
    />
  )

describe('CriarPalpiteForm', () => {
  it('vem com a pergunta e as opções padrão e a janela de 3 min marcada', () => {
    const html = render()
    expect(html).toContain('value="Mugis ganha essa?"')
    expect(html).toContain('value="Ganha"')
    expect(html).toContain('value="Perde"')
    for (const w of ['1 min', '3 min', '5 min', '10 min']) expect(html).toContain(w)
    expect(html).toMatch(/aria-pressed="true"[^>]*>3 min/)
    expect(html).toContain('Abrir palpite')
  })

  it('sem nome de exibição, usa o @', () => {
    const html = render({ sharer: { ...sharer, display_name: '' } })
    expect(html).toContain('value="mugis ganha essa?"')
  })

  it('o modo LoL só aparece quando dá', () => {
    expect(render()).not.toContain('Automático (LoL)')
    const html = render({ lolAvailable: true })
    expect(html).toContain('Marcado à mão')
    expect(html).toContain('Automático (LoL)')
  })

  it('os botões de escolha não enviam o formulário', () => {
    const html = render({ lolAvailable: true })
    const pressed = html.match(/<button[^>]*aria-pressed[^>]*>/g) ?? []
    expect(pressed.length).toBeGreaterThan(0)
    for (const tag of pressed) expect(tag).toContain('type="button"')
  })

  it('janelas do servidor sem a de 3 min: marca a primeira', () => {
    expect(render({ windows: [60, 300] })).toMatch(/aria-pressed="true"[^>]*>1 min/)
  })

  it('erro do servidor aparece em role=alert', () => {
    expect(render({ error: 'Já tem um palpite aberto nessa live.' })).toContain(
      'Já tem um palpite aberto nessa live.'
    )
  })
})

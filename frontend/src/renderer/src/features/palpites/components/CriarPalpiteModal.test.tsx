import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CriarPalpiteForm, ModeHint } from './CriarPalpiteModal'

const sharer = { id: 'mugis', username: 'mugis', display_name: 'Mugis' }

const render = (over: Partial<Parameters<typeof CriarPalpiteForm>[0]> = {}): string =>
  renderToStaticMarkup(
    <CriarPalpiteForm
      sharer={sharer}
      autoModes={[]}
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
    const html = render({ autoModes: ['lol'] })
    expect(html).toContain('Marcado à mão')
    expect(html).toContain('Automático (LoL)')
    expect(html).not.toContain('Automático (TFT)')
  })

  it('o modo TFT só aparece quando dá, com ou sem o LoL', () => {
    const both = render({ autoModes: ['lol', 'tft'] })
    expect(both).toContain('Automático (LoL)')
    expect(both).toContain('Automático (TFT)')
    const tft = render({ autoModes: ['tft'] })
    expect(tft).toContain('Marcado à mão')
    expect(tft).toContain('Automático (TFT)')
    expect(tft).not.toContain('Automático (LoL)')
  })

  it('o modo Dota 2 só aparece quando dá', () => {
    expect(render({ autoModes: ['lol'] })).not.toContain('Automático (Dota 2)')
    expect(render({ autoModes: ['dota'] })).toContain('Automático (Dota 2)')
  })

  it('o modo CS2 aparece quando dá, com o aviso da FACEIT', () => {
    expect(render({ autoModes: ['cs2'] })).toContain('Automático (CS2)')
    expect(renderToStaticMarkup(<ModeHint mode="cs2" />)).toContain(
      'No CS2, só valem partidas jogadas na FACEIT.'
    )
  })

  it('no Dota 2, as regras do resultado pelo histórico', () => {
    expect(renderToStaticMarkup(<ModeHint mode="dota" />)).toContain(
      'O resultado sai alguns minutos depois que a partida acaba.'
    )
  })

  it('no TFT, o aviso de que a opção 1 vale para o top 4; nos outros modos, nada', () => {
    expect(renderToStaticMarkup(<ModeHint mode="tft" />)).toContain(
      'No TFT, a opção 1 ganha se terminar no top 4; senão, a opção 2.'
    )
    expect(renderToStaticMarkup(<ModeHint mode="lol" />)).toBe('')
    expect(renderToStaticMarkup(<ModeHint mode="manual" />)).toBe('')
  })

  it('os botões de escolha não enviam o formulário', () => {
    const html = render({ autoModes: ['lol', 'tft'] })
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

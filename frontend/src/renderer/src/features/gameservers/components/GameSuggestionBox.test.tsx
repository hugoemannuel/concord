import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormEvent, ReactElement } from 'react'
import { GameSuggestionBoxView } from './GameSuggestionBox'

vi.mock('../api/gameSuggestions', () => ({ sendGameSuggestion: vi.fn() }))

type ViewProps = Parameters<typeof GameSuggestionBoxView>[0]
const props = (over: Partial<ViewProps> = {}): ViewProps => ({
  id: 'jogo',
  text: '',
  status: 'idle',
  error: null,
  onChange: () => {},
  onSubmit: () => {},
  ...over
})
const render = (over: Partial<ViewProps> = {}): string => renderToStaticMarkup(<GameSuggestionBoxView {...props(over)} />)

describe('GameSuggestionBoxView', () => {
  it('tem a pergunta, o campo com o exemplo e o limite de 80', () => {
    const html = render()
    expect(html).toContain('Qual jogo você quer ver por aqui?')
    expect(html).toContain('placeholder="Ex.: Valheim, Project Zomboid…"')
    expect(html).toContain('maxLength="80"')
    expect(html).toMatch(/<label[^>]*for="jogo"/)
  })

  it('campo vazio não deixa enviar; com texto deixa', () => {
    expect(render()).toMatch(/<button[^>]*type="submit"[^>]*disabled[^>]*>.*Enviar sugestão/)
    expect(render({ text: 'Valheim' })).not.toMatch(/<button[^>]*type="submit"[^>]*disabled/)
  })

  it('enviando: o botão gira e trava, e o campo não muda até a resposta', () => {
    const html = render({ text: 'Valheim', status: 'sending' })
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled[^>]*aria-busy="true"/)
    expect(html).toMatch(/<input[^>]*readOnly=""/)
    expect(render({ text: 'Valheim' })).not.toContain('readOnly')
  })

  it('agradece depois de enviar e mostra o erro quando falha', () => {
    expect(render({ status: 'sent' })).toContain('Valeu! Sua sugestão chegou para o time.')
    expect(render()).not.toContain('Valeu!')
    expect(render({ error: 'Não deu para enviar a sugestão. Tente de novo.' })).toContain('Não deu para enviar a sugestão. Tente de novo.')
  })

  // Enter no campo envia o formulário (o botão padrão é o Enviar), nunca um
  // dos outros botões: eles são type="button".
  it('Enter no campo envia: só o Enviar é submit e o envio não recarrega a página', () => {
    const html = render({ actions: <button type="button">Fechar</button> })
    expect(html.match(/type="submit"/g)).toHaveLength(1)
    expect(html).toMatch(/<form[^>]*>.*<input.*type="submit".*<\/form>/s)

    const onSubmit = vi.fn()
    const form = GameSuggestionBoxView(props({ text: 'Valheim', onSubmit })) as ReactElement<{ onSubmit(e: FormEvent): void }>
    const preventDefault = vi.fn()
    form.props.onSubmit({ preventDefault } as unknown as FormEvent)
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalled()
  })

  it('botões empilham no celular e ficam lado a lado a partir de sm', () => {
    const html = render()
    expect(html).toContain('flex-col-reverse')
    expect(html).toContain('sm:flex-row')
  })
})

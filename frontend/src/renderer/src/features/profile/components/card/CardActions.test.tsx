import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../../../../app/router', () => ({ default: { navigate: vi.fn() } }))

const { default: CardActions } = await import('./CardActions')
const { useFriendStore } = await import('../../../friends/store/friendStore')

const render = (over: Partial<Parameters<typeof CardActions>[0]> = {}): string =>
  renderToStaticMarkup(
    <CardActions
      userId="u1"
      name="Ana"
      displayName="Ana"
      username="ana_1"
      onClose={() => {}}
      {...over}
    />
  )

describe('CardActions', () => {
  it('com vínculo: mensagem, amizade e mais', () => {
    const html = render({ relationship: 'shared_server' })
    expect(html).toContain('Enviar mensagem')
    expect(html).toContain('Adicionar amigo')
    expect(html).toContain('aria-label="Mais"')
  })

  it('só o servidor oficial em comum: pede amizade, mas não manda mensagem', () => {
    const html = render({ relationship: 'official_server' })
    expect(html).toContain('Adicionar amigo')
    expect(html).toContain('aria-label="Mais"')
    expect(html).not.toContain('Enviar mensagem')
  })

  it('amizade feita com o cartão aberto: a mensagem aparece', () => {
    // O render estático lê o estado inicial do store.
    Object.assign(useFriendStore.getInitialState(), { friends: [{ id: 'u1' }] })
    const html = render({ relationship: 'official_server' })
    Object.assign(useFriendStore.getInitialState(), { friends: [] })
    expect(html).toContain('Enviar mensagem')
    expect(html).not.toContain('Adicionar amigo')
  })

  it('sem vínculo (aberto pelo ranking): nenhum atalho para DM ou amizade', () => {
    const html = render({ relationship: 'none', username: undefined })
    expect(html).not.toContain('Enviar mensagem')
    expect(html).not.toContain('Adicionar amigo')
    expect(html).not.toContain('aria-label="Mais"')
  })

  it('sem vínculo mesmo com o @ guardado de antes: sem atalhos', () => {
    const html = render({ relationship: 'none' })
    expect(html).toBe('')
  })

  it('sem vínculo, mas com pedido recebido: aceita e mostra Mais, sem DM', () => {
    Object.assign(useFriendStore.getInitialState(), {
      pending: [{ user_id: 'u1', username: 'ana_1', display_name: 'Ana', direction: 'incoming', created_at: '' }]
    })
    const html = render({ relationship: 'none', username: undefined })
    Object.assign(useFriendStore.getInitialState(), { pending: [] })
    expect(html).toContain('Aceitar pedido')
    expect(html).toContain('aria-label="Mais"')
    expect(html).not.toContain('Enviar mensagem')
  })
})

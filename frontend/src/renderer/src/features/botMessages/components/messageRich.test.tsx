import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())
vi.mock('../api/interactions', () => ({ sendInteraction: vi.fn(() => new Promise(() => {})) }))
vi.mock('../../music/components/MusicMessage', () => ({ default: () => null }))
vi.mock('../../call/lib/noiseSuppression', () => ({ openMicrophone: vi.fn() }))
vi.mock('../../call/lib/rtc', () => ({}))
vi.mock('../../../app/router', () => ({
  default: { navigate: vi.fn(), state: { location: { pathname: '/' } } },
  router: { navigate: vi.fn(), state: { location: { pathname: '/' } } }
}))

import type { Message } from '../../chat/api/messages'
import MessageItem from '../../chat/components/MessageItem'
import { API_BASE_URL } from '../../../shared/lib/config'
import { useInteractionStore } from '../store/interactionStore'
import type { ButtonComponent, SelectComponent } from '../lib/types'
import BotReplies from './BotReplies'

const noop = (): void => {}
const later = async (): Promise<void> => {}

const msg = (over: Partial<Message> = {}): Message => ({
  id: 'm1',
  author_id: 'b1',
  author: { id: 'b1', username: 'dado', display_name: 'Dado', is_bot: true },
  channel_id: 'c1',
  content: '',
  created_at: '2026-12-23T10:00:00Z',
  ...over
})
const row = (message: Message): string =>
  renderToStaticMarkup(
    <MessageItem
      message={message}
      isHighlighted={false}
      isEditing={false}
      savingEdit={false}
      canReact
      canModerate={false}
      onReply={noop}
      onReact={noop}
      onJumpToMessage={noop}
      onDelete={noop}
      onVote={later}
      onEndPoll={later}
      onCopy={noop}
      onStartEdit={noop}
      onSaveEdit={noop}
      onCancelEdit={noop}
    />
  )
const components = (...list: (ButtonComponent | SelectComponent)[]): Message['components'] => [{ type: 1, components: list }]
const button = { type: 2, style: 1, label: 'Rolar', custom_id: 'rolar' } as const

describe('mensagem de bot na conversa', () => {
  beforeEach(() => useInteractionStore.getState().reset())

  it('selo BOT; em webhook, "Webhook" com o nome da mensagem e sem perfil para abrir', () => {
    expect(row(msg({ content: 'oi' }))).toContain('>BOT</span>')
    const hook = row(msg({ content: 'oi', webhook_id: 'w', author: { id: 'b1', username: 'w', display_name: 'Deploy' } }))
    expect(hook).toContain('>Webhook</span>')
    expect(hook).toContain('Deploy')
    expect(hook).not.toContain('Perfil de')
    expect(row(msg({ content: 'oi', author: { id: 'u', username: 'u', display_name: 'U' } }))).not.toContain('>BOT<')
  })

  it('embed com todas as partes, sem o texto de reserva e sem "Figurinha indisponível"', () => {
    const html = row(
      msg({
        content: 'Reserva',
        content_is_fallback: true,
        embeds: [
          {
            title: 'Título',
            url: 'https://exemplo.com/x',
            description: 'um **negrito** e [um link](https://a.com)',
            color: 0x24934e,
            author: { name: 'Autor' },
            footer: { text: 'Rodapé' },
            timestamp: '2026-12-23T10:00:00Z',
            image: { proxy_url: `${API_BASE_URL}/i/1`, width: 10, height: 5 },
            fields: [
              { name: 'A', value: '1', inline: true },
              { name: 'B', value: '2', inline: true }
            ]
          }
        ]
      })
    )
    expect(html).not.toContain('Reserva')
    expect(html).not.toContain('Figurinha indisponível')
    expect(html).toContain('border-left-color:#24934e')
    expect(html).toMatch(/<a href="https:\/\/exemplo.com\/x"[^>]*rel="noopener noreferrer"[^>]*>Título<\/a>/)
    expect(html).toContain('<strong>negrito</strong>')
    expect(html).toMatch(/<a href="https:\/\/a.com"[^>]*title="a.com"[^>]*>um link<\/a>/)
    expect(html).toContain('@xs:grid-cols-2')
    expect(html).toContain('Abrir imagem Título')
    expect(html).toContain('Rodapé')
  })

  it('texto de bot aceita [rótulo](link); o de pessoa, não', () => {
    const content = 'veja [as regras](https://a.com)'
    expect(row(msg({ content }))).toMatch(/<a href="https:\/\/a.com"[^>]*>as regras<\/a>/)
    expect(row(msg({ content, author: { id: 'u', username: 'u', display_name: 'U' } }))).toContain('[as regras](')
  })

  it('HTML no embed é texto, e imagem de fora não é carregada', () => {
    const html = row(
      msg({
        embeds: [
          { description: '<img src=x onerror=alert(1)>', image: { proxy_url: 'https://evil.test/pixel.png' } }
        ]
      })
    )
    expect(html).toContain('&lt;img src=x')
    expect(html).not.toContain('evil.test')
  })

  it('botões, link e lista', () => {
    const html = row(
      msg({
        content: 'escolha',
        components: components(
          button,
          { type: 2, style: 4, label: 'Apagar', custom_id: 'x', disabled: true },
          { type: 2, style: 5, label: 'Site', url: 'https://a.com' },
          { type: 3, custom_id: 's', placeholder: 'Cor', options: [{ label: 'Azul', value: 'z', default: true }] }
        )
      })
    )
    expect(html).toMatch(/<button[^>]*>(?:(?!<\/button>).)*Rolar/)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Apagar/)
    expect(html).toMatch(/<a href="https:\/\/a.com" target="_blank" rel="noopener noreferrer"/)
    expect(html).toContain('aria-label="Cor: Azul"')
    expect(html).toContain('aria-haspopup="listbox"')
  })

  it('esperando o bot: o botão mostra a rodinha sem perder o foco do teclado; sem resposta, o aviso embaixo', async () => {
    const message = msg({ content: 'x', components: components(button) })
    void useInteractionStore
      .getState()
      .pressComponent({ room: 'channel:c1', bot: { id: 'b1', display_name: 'Dado' }, messageId: 'm1', customId: 'rolar' })
    const waiting = /<button[^>]*aria-disabled="true"[^>]*>/.exec(row(message))?.[0]
    expect(row(message)).toContain('Esperando o bot…')
    expect(waiting).not.toContain('disabled=""')
    useInteractionStore.setState((s) => ({
      pending: s.pending.map((p) => ({ ...p, status: 'failed', error: 'O bot não respondeu.' }))
    }))
    const failed = row(message)
    expect(failed).toContain('O bot não respondeu.')
    expect(failed).not.toContain('Esperando o bot…')
  })

  it('"Fulano usou /comando" acima da resposta', () => {
    const html = row(
      msg({ content: '6', interaction: { user: { id: 'u', username: 'ana', display_name: 'Ana' }, command: 'rolar' } })
    )
    expect(html).toContain('>Ana</button>')
    expect(html).toContain('usou <span class="font-medium text-brand">/rolar</span>')
  })
})

describe('BotReplies', () => {
  const pending = {
    key: 'k', kind: 'command', room: 'channel:c1', bot: { id: 'b1', display_name: 'Dado' }, label: '/rolar',
    error: null, id: 'i', body: { type: 'command', bot_id: 'b1', command: 'rolar', options: {} }
  } as const
  const html = (): string => renderToStaticMarkup(<BotReplies room="channel:c1" />)

  it('efêmera: só nesta sala, com o aviso e o "Dispensar"', () => {
    useInteractionStore.setState({
      pending: [],
      replies: [
        { room: 'channel:c1', interactionId: 'i', message: msg({ id: 'e1', content: 'segredo' }) },
        { room: 'channel:c2', interactionId: 'i', message: msg({ id: 'e2', content: 'outra sala' }) }
      ]
    })
    expect(html()).toContain('segredo')
    expect(html()).toContain('Só você pode ver')
    expect(html()).toContain('Dispensar')
    expect(html()).not.toContain('outra sala')
  })

  it('comando esperando, adiado e sem resposta', () => {
    useInteractionStore.setState({ replies: [], pending: [{ ...pending, status: 'waiting' }] })
    expect(html()).toContain('Dado recebeu o comando…')
    useInteractionStore.setState({ pending: [{ ...pending, status: 'deferred' }] })
    expect(html()).toContain('Dado está pensando…')
    useInteractionStore.setState({ pending: [{ ...pending, status: 'failed', error: 'O bot não respondeu.' }] })
    expect(html()).toContain('O bot não respondeu.')
    expect(html()).toContain('Tentar de novo')
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())
vi.mock('../../call/lib/noiseSuppression', () => ({ openMicrophone: vi.fn() }))
vi.mock('../../call/lib/rtc', () => ({}))
vi.mock('../../../app/router', () => ({
  default: { navigate: vi.fn(), state: { location: { pathname: '/' } } },
  router: { navigate: vi.fn(), state: { location: { pathname: '/' } } }
}))
vi.stubGlobal('document', { body: null })

import type { Message } from '../api/messages'
import { chatPermissionsFor } from '../lib/chatPermissions'
import { useChatStore } from '../store/chatStore'
import { useInteractionStore } from '../../botMessages/store/interactionStore'
import { Perm } from '../../servers/lib/permissions'
import ChatPane from './ChatPane'

const ROOM = 'channel:c1'
const bot = { id: 'b1', username: 'porteiro', display_name: 'Porteiro', is_bot: true }
const message = (over: Partial<Message>): Message => ({
  id: 'm1', author_id: 'b1', author: bot, channel_id: 'c1', content: 'Leia as regras',
  created_at: '2026-12-23T10:00:00Z', ...over
})
const button = (label: string, custom_id: string): Message['components'] => [
  { type: 1, components: [{ type: 2, style: 3, label, custom_id }] }
]
const html = (): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ChatPane room={ROOM} serverId="s1" permissions={chatPermissionsFor(Perm.VIEW_CHANNEL)} />
    </MemoryRouter>
  )
const buttonTag = (out: string, label: string): string | undefined =>
  new RegExp(`<button[^>]*>(?:(?!</button>).)*${label}`).exec(out)?.[0]

describe('canal em que a pessoa só lê', () => {
  beforeEach(() => {
    useInteractionStore.getState().reset()
    useChatStore.setState({
      loadingByRoom: { [ROOM]: false },
      messagesByRoom: {
        [ROOM]: [
          message({
            components: [
              ...button('Aceito', 'aceito')!,
              { type: 1, components: [{ type: 3, custom_id: 'cargo', placeholder: 'Seu cargo', options: [{ label: 'Artista', value: 'a' }] }] }
            ]
          })
        ]
      }
    })
  })

  it('botões e listas do bot continuam ligados, sem o campo de mensagem', () => {
    const out = html()
    expect(out).toContain('Você não tem permissão para enviar mensagens neste canal.')
    expect(out).not.toContain('<textarea')
    expect(buttonTag(out, 'Aceito')).not.toContain('disabled=""')
    expect(/<button[^>]*aria-label="Seu cargo"[^>]*>/.exec(out)?.[0]).not.toContain('disabled=""')
  })

  it('a espera e a falha aparecem na mensagem', () => {
    const body = { type: 'component', message_id: 'm1', custom_id: 'aceito' } as const
    const pending = { key: 'm1:aceito', kind: 'component', room: ROOM, bot, label: '', id: 'i', error: null, body } as const
    useInteractionStore.setState({ pending: [{ ...pending, status: 'waiting' }] })
    expect(html()).toContain('Esperando o bot…')
    useInteractionStore.setState({ pending: [{ ...pending, status: 'failed', error: 'O bot não respondeu.' }] })
    expect(html()).toContain('O bot não respondeu.')
  })

  it('a resposta que só ela vê aparece, com os botões dela ligados', () => {
    useInteractionStore.setState({
      replies: [
        { room: ROOM, interactionId: 'i', message: message({ id: 'e1', content: 'Bem-vinda!', components: button('Desfazer', 'x') }) }
      ]
    })
    const out = html()
    expect(out).toContain('Bem-vinda!')
    expect(out).toContain('Só você pode ver')
    expect(buttonTag(out, 'Desfazer')).not.toContain('disabled=""')
  })

  it('o bot adiou o modal: a espera aparece no fim da conversa', () => {
    useInteractionStore.setState({
      pending: [
        {
          key: 'modal:i', kind: 'command', room: ROOM, bot, label: 'Cadastro', id: 'j', error: null, status: 'deferred',
          body: { type: 'modal', interaction_id: 'i', custom_id: 'f', values: {} }
        }
      ]
    })
    expect(html()).toContain('Porteiro está pensando…')
  })
})

import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ list: [] as unknown[] }))
vi.mock('../../bots/hooks/useLoad', () => ({
  useLoad: () => ({ data: h.list, failed: false, reload: () => undefined, change: () => undefined })
}))
vi.mock('../../../app/router', () => ({ default: { state: { location: { pathname: '/' } } } }))
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import { useServerStore } from '../../servers/store/serverStore'
import { webhook } from '../lib/webhookFixture'
import { useWebhookFocusStore } from '../store/webhookFocusStore'
import ServerWebhooksSection from './ServerWebhooksSection'

const html = (): string => renderToStaticMarkup(<ServerWebhooksSection />)

describe('Webhooks do servidor', () => {
  beforeEach(() => {
    useWebhookFocusStore.getState().clear()
    useServerStore.setState({
      currentServer: { id: 's1', name: 'Turma', owner_id: 'bia' },
      channels: [
        { id: 'c1', name: 'geral', type: 'text' },
        { id: 'c2', name: 'avisos-do-git', type: 'text' }
      ] as never
    })
    h.list = [webhook(), webhook({ id: 'w2', name: 'Loja', channel_id: 'c2' })]
  })

  it('todos os do servidor, com o criar', () => {
    const out = html()
    for (const text of ['Avisos', 'Loja', 'Criar webhook', '#geral · Criado por Bia']) expect(out).toContain(text)
    expect(out).not.toContain('Mostrando só')
  })

  it('vindo de Editar canal: só os dele, com o canal já escolhido', () => {
    useWebhookFocusStore.getState().focus('c2')
    const out = html()
    expect(out).toContain('Mostrando só os de #avisos-do-git.')
    expect(out).toContain('Loja')
    expect(out).not.toContain('#geral · Criado por Bia')
    expect(out).toContain('<option value="c2" selected="">')
  })

  it('nenhum ainda, no servidor e no canal', () => {
    h.list = []
    expect(html()).toContain('Nenhum webhook neste servidor ainda.')
    useWebhookFocusStore.getState().focus('c1')
    expect(html()).toContain('Nenhum webhook neste canal ainda.')
  })
})
